import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import { AppHeader, Button, EmptyState } from "@lcc/ui";
import { bindClockChrome } from "../../platform/telegram/game-chrome.js";
import { MATE_N_BANK } from "./mate-n-bank.js";
import {
  createIdleMateN,
  currentStep,
  reduceMateN,
  type MateNState,
} from "./mate-n-machine.js";
import { PuzzleBoard } from "./PuzzleBoard.js";

type Props = {
  onBack: () => void;
  onBell?: () => void;
  unreadCount?: number;
};

export function MateNScreen({ onBack, onBell, unreadCount = 0 }: Props) {
  const [state, setState] = useState<MateNState>(() => createIdleMateN());
  const [now, setNow] = useState(() => performance.now());
  const title = t("trainers.mateNTitle");

  useEffect(() => {
    if (state.status !== "idle") return;
    setState(
      reduceMateN(createIdleMateN(), {
        type: "start",
        puzzles: MATE_N_BANK,
        atMs: performance.now(),
      }),
    );
  }, [state.status]);

  useEffect(() => bindClockChrome(onBack), [onBack]);

  useEffect(() => {
    if (state.lastWrongAtMs == null) return;
    const id = window.setInterval(() => setNow(performance.now()), 200);
    return () => window.clearInterval(id);
  }, [state.lastWrongAtMs]);

  const step = currentStep(state);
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
            title={t("trainers.mateNDoneTitle")}
            body={t("trainers.mateNDoneBody", {
              solved: state.solvedIds.length,
              skipped: state.skippedIds.length,
            })}
          />
          <div className="sprint-actions">
            <Button
              type="button"
              onClick={() =>
                setState((prev) =>
                  reduceMateN(prev, {
                    type: "restart",
                    atMs: performance.now(),
                  }),
                )
              }
            >
              {t("trainers.again")}
            </Button>
            <Button type="button" variant="secondary" onClick={onBack}>
              {t("trainers.toHub")}
            </Button>
          </div>
        </main>
      </div>
    );
  }

  if (!step) {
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
            {t("trainers.toHub")}
          </Button>
        </main>
      </div>
    );
  }

  const puzzle = state.puzzles[state.puzzleIndex]!;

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
          <p className="sprint-timer muted">
            {t("trainers.mateNProgress", {
              mateIn: puzzle.mateIn,
              move: state.stepIndex + 1,
              moves: puzzle.steps.length,
            })}
          </p>
        </div>
        <p className="muted sprint-side">
          {step.sideToMove === "w" ? t("trainers.sideWhite") : t("trainers.sideBlack")}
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
          key={`${puzzle.id}-${state.stepIndex}`}
          fen={step.fen}
          sideToMove={step.sideToMove}
          ariaLabel={t("trainers.boardLabel")}
          onMove={(uci) =>
            setState((prev) =>
              reduceMateN(prev, {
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
                reduceMateN(prev, { type: "skip", atMs: performance.now() }),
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
                reduceMateN(prev, { type: "quit", atMs: performance.now() }),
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
