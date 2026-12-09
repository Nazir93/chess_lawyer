import type { MateNPuzzle } from "./mate-n-types.js";

/**
 * Assumed fictional mate-in-2 bank (spec 0059).
 * Each step is the board before the player's move; the next step's FEN
 * already includes that move plus the Assumed opponent reply (main line).
 * Checked with chess.js in mate-n-bank.test.ts. Replace with club content later.
 */
export const MATE_N_BANK: readonly MateNPuzzle[] = [
  {
    id: "mn2-01",
    mateIn: 2,
    steps: [
      {
        fen: "8/8/8/8/8/k7/2K5/7R w - - 0 1",
        sideToMove: "w",
        solutionUci: "h1h4",
      },
      {
        // After Rh4 and Assumed …Ka2
        fen: "8/8/8/8/7R/8/k1K5/8 w - - 2 2",
        sideToMove: "w",
        solutionUci: "h4a4",
      },
    ],
  },
  {
    id: "mn2-02",
    mateIn: 2,
    steps: [
      {
        fen: "8/8/8/8/k7/2K5/8/7R w - - 0 1",
        sideToMove: "w",
        solutionUci: "h1h5",
      },
      {
        // After Rh5 and Assumed …Ka3
        fen: "8/8/8/7R/8/k1K5/8/8 w - - 2 2",
        sideToMove: "w",
        solutionUci: "h5a5",
      },
    ],
  },
  {
    id: "mn2-03",
    mateIn: 2,
    steps: [
      {
        fen: "4k3/8/3K4/8/8/8/8/7Q w - - 0 1",
        sideToMove: "w",
        solutionUci: "h1f3",
      },
      {
        // After Qf3 and Assumed …Kd8
        fen: "3k4/8/3K4/8/8/5Q2/8/8 w - - 2 2",
        sideToMove: "w",
        solutionUci: "f3a8",
      },
    ],
  },
];
