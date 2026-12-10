import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "@lcc/i18n";
import { AppHeader, Button } from "@lcc/ui";
import {
  bindClockChrome,
  hapticFlag,
  hapticMove,
  requestWakeLock,
} from "../../platform/telegram/game-chrome.js";
import {
  createInitialClockState,
  liveRemaining,
  pauseForLeave,
  reduceClock,
  type ClockSide,
  type ClockState,
} from "./clock-machine.js";
import { formatClockMs } from "./format-time.js";
import { OpponentPicker } from "./OpponentPicker.js";
import {
  CLOCK_PRESETS,
  controlFromCustom,
  formatControlLabel,
  type NamedClockPresetId,
} from "./presets.js";
import { loadClock, persistClock } from "./storage.js";

type Props = {
  selfUserId: string | null;
  initial?: ClockState | null;
  onSessionChange: (state: ClockState) => void;
  onBack: () => void;
  onBell?: () => void;
  unreadCount?: number;
};

type Sheet = "none" | "settings" | "opponent" | "resetConfirm" | "presetConfirm";

type PendingControl =
  | { kind: "preset"; presetId: NamedClockPresetId }
  | { kind: "custom"; baseMinutes: number; incrementSeconds: number };

export function ClockScreen({
  selfUserId,
  initial,
  onSessionChange,
  onBack,
  onBell,
  unreadCount = 0,
}: Props) {
  const [state, setState] = useState<ClockState>(
    () => initial ?? loadClock() ?? createInitialClockState(),
  );
  const [now, setNow] = useState(() => performance.now());
  const [sheet, setSheet] = useState<Sheet>("none");
  const [pendingControl, setPendingControl] = useState<PendingControl | null>(null);
  const [customBase, setCustomBase] = useState("5");
  const [customInc, setCustomInc] = useState("3");
  const liveRef = useRef(state);
  liveRef.current = state;
  const announceRef = useRef<HTMLParagraphElement | null>(null);
  const flaggedRef = useRef(false);

  const apply = useCallback(
    (event: Parameters<typeof reduceClock>[1], at = performance.now()) => {
      setState((prev) => {
        const next = reduceClock(prev, event, at);
        liveRef.current = next;
        return next;
      });
      setNow(at);
    },
    [],
  );

  useEffect(() => {
    onSessionChange(state);
    persistClock(state);
  }, [state, onSessionChange]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const n = performance.now();
      setNow(n);
      setState((prev) => {
        const next = reduceClock(prev, { type: "tick" }, n);
        liveRef.current = next;
        return next;
      });
    }, 100);
    const onVis = () => {
      const n = performance.now();
      setNow(n);
      setState((prev) => {
        const next = reduceClock(prev, { type: "tick" }, n);
        liveRef.current = next;
        return next;
      });
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    const leave = () => {
      const n = performance.now();
      const next = pauseForLeave(liveRef.current, n);
      liveRef.current = next;
      setState(next);
      onSessionChange(next);
      persistClock(next);
      onBack();
    };
    return bindClockChrome(leave);
  }, [onBack, onSessionChange]);

  useEffect(() => {
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;
    if (state.status === "running") {
      void requestWakeLock().then((lock) => {
        if (cancelled) {
          void lock?.release();
          return;
        }
        sentinel = lock;
      });
    }
    return () => {
      cancelled = true;
      void sentinel?.release();
    };
  }, [state.status]);

  useEffect(() => {
    if (state.status === "finished" && state.flaggedSide && !flaggedRef.current) {
      flaggedRef.current = true;
      hapticFlag();
      if (announceRef.current) {
        announceRef.current.textContent =
          state.flaggedSide === "top"
            ? t("clock.flaggedTop")
            : t("clock.flaggedBottom");
      }
    }
    if (state.status !== "finished") flaggedRef.current = false;
  }, [state.status, state.flaggedSide]);

  const remaining = liveRemaining(state, now);
  const presetLabel =
    state.presetId === "custom"
      ? formatControlLabel(state.control)
      : (CLOCK_PRESETS.find((p) => p.id === state.presetId)?.label ?? state.presetId);

  function onSidePointer(side: ClockSide) {
    const n = performance.now();
    const before = liveRef.current;
    const next = reduceClock(before, { type: "tap", side }, n);
    liveRef.current = next;
    setState(next);
    setNow(n);
    if (
      next.status === "running" &&
      before.status === "running" &&
      next.activeSide !== before.activeSide
    ) {
      hapticMove();
      if (announceRef.current) {
        announceRef.current.textContent =
          next.activeSide === "top" ? t("clock.activeTop") : t("clock.activeBottom");
      }
    }
  }

  function handleBack() {
    const n = performance.now();
    const next = pauseForLeave(liveRef.current, n);
    liveRef.current = next;
    setState(next);
    onSessionChange(next);
    persistClock(next);
    onBack();
  }

  function applyPreset(id: NamedClockPresetId) {
    if (state.status === "running" || state.status === "paused") {
      setPendingControl({ kind: "preset", presetId: id });
      setSheet("presetConfirm");
      return;
    }
    apply({ type: "setPreset", presetId: id });
    setSheet("none");
  }

  function applyCustom() {
    const baseMinutes = Number(customBase);
    const incrementSeconds = Number(customInc);
    if (!controlFromCustom(baseMinutes, incrementSeconds)) return;
    if (state.status === "running" || state.status === "paused") {
      setPendingControl({ kind: "custom", baseMinutes, incrementSeconds });
      setSheet("presetConfirm");
      return;
    }
    apply({ type: "setCustomControl", baseMinutes, incrementSeconds });
    setSheet("none");
  }

  if (sheet === "opponent") {
    return (
      <OpponentPicker
        selfUserId={selfUserId}
        onClose={() => setSheet("none")}
        onSelect={(opponent) => {
          apply({ type: "setOpponent", opponent });
          setSheet("none");
        }}
      />
    );
  }

  return (
    <div className="clock-screen">
      <AppHeader
        title={t("clock.title")}
        onBack={handleBack}
        onBell={onBell}
        unreadCount={unreadCount}
      />

      <button
        type="button"
        className={`clock-face clock-face--top${
          state.activeSide === "top" && state.status === "running" ? " is-active" : ""
        }${state.flaggedSide === "top" ? " is-flagged" : ""}`}
        onPointerDown={(e) => {
          e.preventDefault();
          onSidePointer("top");
        }}
      >
        <span className="clock-time">{formatClockMs(remaining.top)}</span>
        <span
          className="clock-opponent"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            // Mid game: do not steal the top player's move tap.
            if (state.status === "running") return;
            setSheet("opponent");
          }}
        >
          {state.opponent?.displayName ?? t("clock.opponentPlaceholder")}
        </span>
      </button>

      <div className="clock-bar">
        <button
          type="button"
          className="clock-bar-btn"
          aria-label={t("clock.settings")}
          onClick={() => setSheet("settings")}
        >
          ⚙
        </button>
        {state.status === "running" ? (
          <button
            type="button"
            className="clock-bar-btn"
            aria-label={t("clock.pause")}
            onClick={() => apply({ type: "pause" })}
          >
            ❚❚
          </button>
        ) : null}
        {state.status === "paused" ? (
          <button
            type="button"
            className="clock-bar-btn"
            aria-label={t("clock.resume")}
            onClick={() => apply({ type: "resume" })}
          >
            ▶
          </button>
        ) : null}
        <span className="clock-control-label">{presetLabel}</span>
        {state.status !== "idle" ? (
          <button
            type="button"
            className="clock-bar-btn"
            onClick={() => {
              if (state.status === "finished") {
                apply({ type: "reset" });
              } else {
                setSheet("resetConfirm");
              }
            }}
          >
            {t("clock.reset")}
          </button>
        ) : null}
      </div>

      <button
        type="button"
        className={`clock-face clock-face--bottom${
          state.activeSide === "bottom" && state.status === "running"
            ? " is-active"
            : ""
        }${state.flaggedSide === "bottom" ? " is-flagged" : ""}`}
        onPointerDown={(e) => {
          e.preventDefault();
          onSidePointer("bottom");
        }}
      >
        <span className="clock-time">{formatClockMs(remaining.bottom)}</span>
      </button>

      {state.status === "finished" ? (
        <p className="clock-flag-banner" role="status">
          {state.flaggedSide === "top"
            ? t("clock.flaggedTop")
            : t("clock.flaggedBottom")}
        </p>
      ) : null}

      <p className="sr-only" aria-live="polite" ref={announceRef} />

      {sheet === "settings" ? (
        <div className="clock-sheet" role="dialog" aria-label={t("clock.settings")}>
          <header className="clock-sheet-header">
            <h2>{t("clock.settings")}</h2>
            <Button type="button" variant="ghost" onClick={() => setSheet("none")}>
              {t("actions.back")}
            </Button>
          </header>
          <ul className="clock-preset-list">
            {CLOCK_PRESETS.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className={
                    p.id === state.presetId
                      ? "clock-preset is-selected"
                      : "clock-preset"
                  }
                  onClick={() => applyPreset(p.id)}
                >
                  {p.label}
                </button>
              </li>
            ))}
          </ul>
          <div className="clock-custom">
            <p className="clock-custom__title">{t("clock.customTitle")}</p>
            <label className="clock-custom__field">
              <span>{t("clock.customBase")}</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={180}
                value={customBase}
                onChange={(e) => setCustomBase(e.target.value)}
              />
            </label>
            <label className="clock-custom__field">
              <span>{t("clock.customIncrement")}</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={60}
                value={customInc}
                onChange={(e) => setCustomInc(e.target.value)}
              />
            </label>
            <Button type="button" onClick={applyCustom}>
              {t("clock.customApply")}
            </Button>
          </div>
        </div>
      ) : null}

      {sheet === "resetConfirm" || sheet === "presetConfirm" ? (
        <div className="clock-sheet" role="dialog">
          <p>{t("clock.resetConfirm")}</p>
          <div className="clock-sheet-actions">
            <Button type="button" variant="secondary" onClick={() => setSheet("none")}>
              {t("dialog.cancel")}
            </Button>
            <Button
              type="button"
              onClick={() => {
                const n = performance.now();
                setState((prev) => {
                  let next = reduceClock(prev, { type: "reset" }, n);
                  if (sheet === "presetConfirm" && pendingControl) {
                    next =
                      pendingControl.kind === "preset"
                        ? reduceClock(
                            next,
                            { type: "setPreset", presetId: pendingControl.presetId },
                            n,
                          )
                        : reduceClock(
                            next,
                            {
                              type: "setCustomControl",
                              baseMinutes: pendingControl.baseMinutes,
                              incrementSeconds: pendingControl.incrementSeconds,
                            },
                            n,
                          );
                  }
                  liveRef.current = next;
                  return next;
                });
                setPendingControl(null);
                setSheet("none");
                setNow(n);
              }}
            >
              {t("dialog.confirm")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
