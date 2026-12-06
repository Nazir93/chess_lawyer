import type { Puzzle } from "./types.js";
import { movesMatch } from "./solution.js";

export type SprintStatus = "idle" | "running" | "finished";

export type SprintState = {
  status: SprintStatus;
  puzzles: readonly Puzzle[];
  puzzleIndex: number;
  solvedIds: string[];
  skippedIds: string[];
  startedAtMs: number | null;
  finishedAtMs: number | null;
  lastWrongAtMs: number | null;
};

export type SprintEvent =
  | { type: "start"; puzzles: readonly Puzzle[]; atMs: number }
  | { type: "attempt"; uci: string; atMs: number }
  | { type: "skip"; atMs: number }
  | { type: "quit"; atMs: number }
  | { type: "restart"; atMs: number };

export function createIdleSprint(): SprintState {
  return {
    status: "idle",
    puzzles: [],
    puzzleIndex: 0,
    solvedIds: [],
    skippedIds: [],
    startedAtMs: null,
    finishedAtMs: null,
    lastWrongAtMs: null,
  };
}

function finish(state: SprintState, atMs: number): SprintState {
  return {
    ...state,
    status: "finished",
    finishedAtMs: atMs,
    lastWrongAtMs: null,
  };
}

function advance(state: SprintState, atMs: number): SprintState {
  const nextIndex = state.puzzleIndex + 1;
  if (nextIndex >= state.puzzles.length) {
    return finish({ ...state, puzzleIndex: nextIndex }, atMs);
  }
  return {
    ...state,
    puzzleIndex: nextIndex,
    lastWrongAtMs: null,
  };
}

export function currentPuzzle(state: SprintState): Puzzle | null {
  if (state.status !== "running") return null;
  return state.puzzles[state.puzzleIndex] ?? null;
}

export function elapsedMs(state: SprintState, nowMs: number): number {
  if (state.startedAtMs == null) return 0;
  const end = state.finishedAtMs ?? nowMs;
  return Math.max(0, Math.floor(end - state.startedAtMs));
}

export function reduceSprint(state: SprintState, event: SprintEvent): SprintState {
  switch (event.type) {
    case "start": {
      if (event.puzzles.length === 0) return state;
      return {
        status: "running",
        puzzles: event.puzzles,
        puzzleIndex: 0,
        solvedIds: [],
        skippedIds: [],
        startedAtMs: event.atMs,
        finishedAtMs: null,
        lastWrongAtMs: null,
      };
    }
    case "restart": {
      if (state.puzzles.length === 0) return state;
      return {
        status: "running",
        puzzles: state.puzzles,
        puzzleIndex: 0,
        solvedIds: [],
        skippedIds: [],
        startedAtMs: event.atMs,
        finishedAtMs: null,
        lastWrongAtMs: null,
      };
    }
    case "attempt": {
      if (state.status !== "running") return state;
      const puzzle = state.puzzles[state.puzzleIndex];
      if (!puzzle) return state;
      if (!movesMatch(event.uci, puzzle.solutionUci)) {
        return { ...state, lastWrongAtMs: event.atMs };
      }
      const solvedIds = state.solvedIds.includes(puzzle.id)
        ? state.solvedIds
        : [...state.solvedIds, puzzle.id];
      return advance({ ...state, solvedIds }, event.atMs);
    }
    case "skip": {
      if (state.status !== "running") return state;
      const puzzle = state.puzzles[state.puzzleIndex];
      if (!puzzle) return state;
      const skippedIds = state.skippedIds.includes(puzzle.id)
        ? state.skippedIds
        : [...state.skippedIds, puzzle.id];
      return advance({ ...state, skippedIds }, event.atMs);
    }
    case "quit": {
      if (state.status !== "running") return state;
      return finish(state, event.atMs);
    }
    default:
      return state;
  }
}
