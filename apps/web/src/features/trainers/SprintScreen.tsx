import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import { AppHeader, Button, EmptyState } from "@lcc/ui";
import { bindClockChrome } from "../../platform/telegram/game-chrome.js";
import { SPRINT_BANK } from "./bank.js";
import { formatElapsedMs } from "./format-elapsed.js";
import { PuzzleBoard } from "./PuzzleBoard.js";
import {
  createIdleSprint,
  currentPuzzle,
  elapsedMs,
  reduceSprint,
  type SprintState,
} from "./sprint-machine.js";

type Props = {
  variant?: "sprint" | "mate1";
  onBack: () => void;
  onBell?: () => void;
  unreadCount?: number;
};

export function SprintScreen({
  variant = "sprint",
  onBack,
  onBell,
  unreadCount = 0,
}: Props) {
  const [state, setState] = useState<SprintState>(() => createIdleSprint());
  const [now, setNow] = useState(() => performance.now());
  const isMate1 = variant === "mate1";
  const title = isMate1 ? t("trainers.mate1Title") : t("trainers.sprintTitle");
  const backLabel = t("trainers.toHub");

  useEffect(() => {
    if (state.status !== "idle") return;
    setState(
      reduceSprint(createIdleSprint(), {
        type: "start",
        puzzles: SPRINT_BANK,
        atMs: performance.now(),
      }),
    );
  }, [state.status]);

  useEffect(() => {
    if (state.status !== "running" || isMate1) return;
    const id = window.setInterval(() => setNow(performance.now()), 200);
    return () => window.clearInterval(id);
  }, [state.status, isMate1]);

  useEffect(() => bindClockChrome(onBack), [onBack]);

  const puzzle = currentPuzzle(state);
  const elapsed = elapsedMs(state, now);
  const wrongFlash = state.lastWrongAtMs != null && now - state.lastWrongAtMs < 900;

  if (state.status === "finished") {
    return (
      <div className="app-shell sprint-screen">
        <AppHeader
          title={title}
          onBack={onBack}
          onBell={onBell}
          unreadCount={unreadCount}
        />
        <main className="sprint-main">
          <EmptyState
            title={isMate1 ? t("trainers.mate1DoneTitle") : t("trainers.doneTitle")}
            body={
              isMate1
                ? t("trainers.mate1DoneBody", {
                    solved: state.solvedIds.length,
                    skipped: state.skippedIds.length,
                  })
                : t("trainers.doneBody", {
                    solved: state.solvedIds.length,
                    skipped: state.skippedIds.length,
                    time: formatElapsedMs(elapsed),
                  })
            }
          />
          <div className="sprint-actions">
            <Button
              type="button"
              onClick={() =>
                setState((prev) =>
                  reduceSprint(prev, {
                    type: "restart",
                    atMs: performance.now(),
                  }),
                )
              }
            >
              {t("trainers.again")}
            </Button>
            <Button type="button" variant="secondary" onClick={onBack}>
              {backLabel}
            </Button>
          </div>
        </main>
      </div>
    );
  }

  if (!puzzle) {
    return (
      <div className="app-shell sprint-screen">
        <AppHeader
          title={title}
          onBack={onBack}
          onBell={onBell}
          unreadCount={unreadCount}
        />
        <main className="sprint-main">
          <p className="muted">{t("auth.splashLoading")}</p>
          <Button type="button" variant="ghost" onClick={onBack}>
            {backLabel}
          </Button>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell sprint-screen">
      <AppHeader
        title={title}
        onBack={onBack}
        onBell={onBell}
        unreadCount={unreadCount}
      />
      <main className="sprint-main">
        <div className="sprint-meta">
          <p className="sprint-progress">
            {t("trainers.progress", {
              current: state.puzzleIndex + 1,
              total: state.puzzles.length,
            })}
          </p>
          {isMate1 ? (
            <p className="sprint-timer muted">{t("trainers.mate1NoTimer")}</p>
          ) : (
            <p className="sprint-timer" aria-live="polite">
              {formatElapsedMs(elapsed)}
            </p>
          )}
        </div>
        <p className="muted sprint-side">
          {puzzle.sideToMove === "w"
            ? t("trainers.sideWhite")
            : t("trainers.sideBlack")}
        </p>
        {wrongFlash ? (
          <p className="sprint-wrong" role="status">
            {t("trainers.wrong")}
          </p>
        ) : (
          <p className="sprint-wrong sprint-wrong--placeholder" aria-hidden>
            {"\u00a0"}
          </p>
        )}
        <PuzzleBoard
          key={puzzle.id}
          fen={puzzle.fen}
          sideToMove={puzzle.sideToMove}
          ariaLabel={t("trainers.boardLabel")}
          onMove={(uci) =>
            setState((prev) =>
              reduceSprint(prev, {
                type: "attempt",
                uci,
                atMs: performance.now(),
              }),
            )
          }
        />
        <div className="sprint-actions">
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              setState((prev) =>
                reduceSprint(prev, { type: "skip", atMs: performance.now() }),
              )
            }
          >
            {t("trainers.skip")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() =>
              setState((prev) =>
                reduceSprint(prev, { type: "quit", atMs: performance.now() }),
              )
            }
          >
            {t("trainers.quit")}
          </Button>
        </div>
      </main>
    </div>
  );
}
