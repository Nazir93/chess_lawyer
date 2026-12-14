import type { QuizItem } from "./quiz-types.js";

export type QuizStatus = "idle" | "running" | "finished";

export type QuizState = {
  status: QuizStatus;
  items: readonly QuizItem[];
  index: number;
  /** Correct on the first attempt (shown as «Верно»). */
  firstTryIds: string[];
  /** Eventually answered correctly (may include retries). */
  solvedIds: string[];
  skippedIds: string[];
  /** True after a wrong answer on the current item until advance. */
  missedCurrent: boolean;
  lastWrongAtMs: number | null;
};

export type QuizEvent =
  | { type: "start"; items: readonly QuizItem[]; atMs: number }
  | { type: "answer"; choiceIndex: number; atMs: number }
  | { type: "skip"; atMs: number }
  | { type: "quit"; atMs: number }
  | { type: "restart"; atMs: number };

export function createIdleQuiz(): QuizState {
  return {
    status: "idle",
    items: [],
    index: 0,
    firstTryIds: [],
    solvedIds: [],
    skippedIds: [],
    missedCurrent: false,
    lastWrongAtMs: null,
  };
}

export function currentItem(state: QuizState): QuizItem | null {
  if (state.status !== "running") return null;
  return state.items[state.index] ?? null;
}

function advance(
  state: QuizState,
  patch: Partial<Pick<QuizState, "firstTryIds" | "solvedIds" | "skippedIds">>,
): QuizState {
  const next = state.index + 1;
  if (next >= state.items.length) {
    return {
      ...state,
      ...patch,
      status: "finished",
      missedCurrent: false,
      lastWrongAtMs: null,
    };
  }
  return {
    ...state,
    ...patch,
    index: next,
    missedCurrent: false,
    lastWrongAtMs: null,
  };
}

export function reduceQuiz(state: QuizState, event: QuizEvent): QuizState {
  switch (event.type) {
    case "start": {
      if (event.items.length === 0) {
        return { ...createIdleQuiz(), status: "finished" };
      }
      return {
        status: "running",
        items: event.items,
        index: 0,
        firstTryIds: [],
        solvedIds: [],
        skippedIds: [],
        missedCurrent: false,
        lastWrongAtMs: null,
      };
    }
    case "restart": {
      if (state.items.length === 0) return createIdleQuiz();
      return reduceQuiz(createIdleQuiz(), {
        type: "start",
        items: state.items,
        atMs: event.atMs,
      });
    }
    case "quit": {
      if (state.status !== "running") return state;
      return {
        ...state,
        status: "finished",
        missedCurrent: false,
        lastWrongAtMs: null,
      };
    }
    case "skip": {
      if (state.status !== "running") return state;
      const item = currentItem(state);
      if (!item) return state;
      return advance(state, {
        skippedIds: [...state.skippedIds, item.id],
      });
    }
    case "answer": {
      if (state.status !== "running") return state;
      const item = currentItem(state);
      if (!item) return state;
      if (event.choiceIndex !== item.correctIndex) {
        return {
          ...state,
          missedCurrent: true,
          lastWrongAtMs: event.atMs,
        };
      }
      const firstTryIds = state.missedCurrent
        ? state.firstTryIds
        : [...state.firstTryIds, item.id];
      return advance(state, {
        firstTryIds,
        solvedIds: [...state.solvedIds, item.id],
      });
    }
    default:
      return state;
  }
}
