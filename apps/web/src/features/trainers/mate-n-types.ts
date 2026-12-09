import type { SideToMove } from "./types.js";

/** One player move; next step FEN already includes the Assumed opponent reply. */
export type MateNStep = {
  fen: string;
  sideToMove: SideToMove;
  solutionUci: string;
};

/** Assumed multi move mate puzzle (no engine). */
export type MateNPuzzle = {
  id: string;
  mateIn: number;
  steps: readonly MateNStep[];
};
