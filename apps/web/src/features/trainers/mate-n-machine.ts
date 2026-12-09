import { movesMatch } from "./solution.js";
import type { MateNPuzzle, MateNStep } from "./mate-n-types.js";

export type MateNStatus = "idle" | "running" | "finished";

export type MateNState = {
  status: MateNStatus;
  puzzles: readonly MateNPuzzle[];
  puzzleIndex: number;
  stepIndex: number;
  solvedIds: string[];
  skippedIds: string[];
  lastWrongAtMs: number | null;
  startedAtMs: number | null;
};

export type MateNEvent =
  | { type: "start"; puzzles: readonly MateNPuzzle[]; atMs: number }
  | { type: "attempt"; uci: string; atMs: number }
  | { type: "skip"; atMs: number }
  | { type: "quit"; atMs: number }
  | { type: "restart"; atMs: number };

export function createIdleMateN(): MateNState {
  return {
    status: "idle",
    puzzles: [],
    puzzleIndex: 0,
    stepIndex: 0,
    solvedIds: [],
    skippedIds: [],
    lastWrongAtMs: null,
    startedAtMs: null,
  };
}

export function currentPuzzle(state: MateNState): MateNPuzzle | null {
  if (state.status !== "running") return null;
  return state.puzzles[state.puzzleIndex] ?? null;
}

export function currentStep(state: MateNState): MateNStep | null {
  const puzzle = currentPuzzle(state);
  if (!puzzle) return null;
  return puzzle.steps[state.stepIndex] ?? null;
}

function advanceAfterSolve(
  state: MateNState,
  puzzle: MateNPuzzle,
  atMs: number,
): MateNState {
  const solvedIds = [...state.solvedIds, puzzle.id];
  const nextIndex = state.puzzleIndex + 1;
  if (nextIndex >= state.puzzles.length) {
    return {
      ...state,
      status: "finished",
      solvedIds,
      stepIndex: 0,
      lastWrongAtMs: null,
    };
  }
  return {
    ...state,
    puzzleIndex: nextIndex,
    stepIndex: 0,
    solvedIds,
    lastWrongAtMs: null,
    startedAtMs: state.startedAtMs ?? atMs,
  };
}

export function reduceMateN(state: MateNState, event: MateNEvent): MateNState {
  switch (event.type) {
    case "start": {
      if (event.puzzles.length === 0) {
        return { ...createIdleMateN(), status: "finished" };
      }
      return {
        status: "running",
        puzzles: event.puzzles,
        puzzleIndex: 0,
        stepIndex: 0,
        solvedIds: [],
        skippedIds: [],
        lastWrongAtMs: null,
        startedAtMs: event.atMs,
      };
    }
    case "restart": {
      if (state.puzzles.length === 0) return createIdleMateN();
      return reduceMateN(createIdleMateN(), {
        type: "start",
        puzzles: state.puzzles,
        atMs: event.atMs,
      });
    }
    case "quit": {
      if (state.status !== "running") return state;
      return { ...state, status: "finished", lastWrongAtMs: null };
    }
    case "skip": {
      if (state.status !== "running") return state;
      const puzzle = currentPuzzle(state);
      if (!puzzle) return state;
      const skippedIds = [...state.skippedIds, puzzle.id];
      const nextIndex = state.puzzleIndex + 1;
      if (nextIndex >= state.puzzles.length) {
        return {
          ...state,
          status: "finished",
          skippedIds,
          stepIndex: 0,
          lastWrongAtMs: null,
        };
      }
      return {
        ...state,
        puzzleIndex: nextIndex,
        stepIndex: 0,
        skippedIds,
        lastWrongAtMs: null,
      };
    }
    case "attempt": {
      if (state.status !== "running") return state;
      const puzzle = currentPuzzle(state);
      const step = currentStep(state);
      if (!puzzle || !step) return state;
      if (!movesMatch(event.uci, step.solutionUci)) {
        return { ...state, lastWrongAtMs: event.atMs };
      }
      const nextStep = state.stepIndex + 1;
      if (nextStep >= puzzle.steps.length) {
        return advanceAfterSolve(state, puzzle, event.atMs);
      }
      return {
        ...state,
        stepIndex: nextStep,
        lastWrongAtMs: null,
      };
    }
    default:
      return state;
  }
}
