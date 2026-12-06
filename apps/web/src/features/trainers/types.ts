export type SideToMove = "w" | "b";

/** Fictional puzzle row. Swap bank data later without API changes. */
export type Puzzle = {
  id: string;
  fen: string;
  sideToMove: SideToMove;
  /** UCI, e.g. e2e4 or e7e8q */
  solutionUci: string;
  theme?: string;
};
