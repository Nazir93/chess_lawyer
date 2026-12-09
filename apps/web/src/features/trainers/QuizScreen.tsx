import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import { AppHeader, Button, EmptyState } from "@lcc/ui";
import { bindClockChrome } from "../../platform/telegram/game-chrome.js";
import { QUIZ_BANK } from "./quiz-bank.js";
import {
  createIdleQuiz,
  currentItem,
  reduceQuiz,
  type QuizState,
} from "./quiz-machine.js";

type Props = {
  onBack: () => void;
  onBell?: () => void;
  unreadCount?: number;
};

export function QuizScreen({ onBack, onBell, unreadCount = 0 }: Props) {
  const [state, setState] = useState<QuizState>(() => createIdleQuiz());
  const [now, setNow] = useState(() => performance.now());
  const title = t("trainers.quizTitle");

  useEffect(() => {
    if (state.status !== "idle") return;
    setState(
      reduceQuiz(createIdleQuiz(), {
        type: "start",
        items: QUIZ_BANK,
        atMs: performance.now(),
      }),
    );
  }, [state.status]);

  useEffect(() => bindClockChrome(onBack), [onBack]);

  useEffect(() => {
    if (state.lastWrongAtMs == null) return;
    const id = window.setTimeout(() => setNow(performance.now()), 200);
    const clear = window.setInterval(() => setNow(performance.now()), 200);
    const stop = window.setTimeout(() => {
      window.clearInterval(clear);
    }, 1000);
    return () => {
      window.clearTimeout(id);
      window.clearInterval(clear);
      window.clearTimeout(stop);
    };
  }, [state.lastWrongAtMs]);

  const item = currentItem(state);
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
            title={t("trainers.quizDoneTitle")}
            body={t("trainers.quizDoneBody", {
              solved: state.solvedIds.length,
              skipped: state.skippedIds.length,
            })}
          />
          <div className="sprint-actions">
            <Button
              type="button"
              onClick={() =>
                setState((prev) =>
                  reduceQuiz(prev, {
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

  if (!item) {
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
              current: state.index + 1,
              total: state.items.length,
            })}
          </p>
          <p className="sprint-timer muted">{t("trainers.quizNoTimer")}</p>
        </div>
        <p className="quiz-prompt">{item.prompt}</p>
        {wrongFlash ? (
          <p className="sprint-wrong" role="status">
            {t("trainers.quizWrong")}
          </p>
        ) : (
          <p className="sprint-wrong sprint-wrong--placeholder" aria-hidden>
            {"\u00a0"}
          </p>
        )}
        <ul className="quiz-choices">
          {item.choices.map((label, choiceIndex) => (
            <li key={`${item.id}-${choiceIndex}`}>
              <button
                type="button"
                className="quiz-choice"
                onClick={() =>
                  setState((prev) =>
                    reduceQuiz(prev, {
                      type: "answer",
                      choiceIndex,
                      atMs: performance.now(),
                    }),
                  )
                }
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
        <div className="sprint-actions">
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              setState((prev) =>
                reduceQuiz(prev, { type: "skip", atMs: performance.now() }),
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
                reduceQuiz(prev, { type: "quit", atMs: performance.now() }),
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
