import type { MateNPuzzle } from "./mate-n-types.js";

/**
 * Assumed fictional mate-in-2 bank (spec 0059).
 * Each step is the board before the player's move; the next step's FEN
 * already includes that move plus the Assumed opponent reply.
 * Replace with club-approved lines later.
 */
export const MATE_N_BANK: readonly MateNPuzzle[] = [
  {
    id: "mn2-01",
    mateIn: 2,
    steps: [
      {
        fen: "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
        sideToMove: "w",
        solutionUci: "e1e8",
      },
      {
        // After Re8+ and Assumed …Kh7
        fen: "4R2k/5ppp/8/8/8/8/5PPP/6K1 w - - 2 2",
        sideToMove: "w",
        solutionUci: "e8h8",
      },
    ],
  },
  {
    id: "mn2-02",
    mateIn: 2,
    steps: [
      {
        fen: "7k/6pp/8/8/8/8/6PP/1R4K1 w - - 0 1",
        sideToMove: "w",
        solutionUci: "b1b8",
      },
      {
        // After Rb8+ and Assumed …Kg7
        fen: "1R6/6kp/6p1/8/8/8/6PP/6K1 w - - 2 2",
        sideToMove: "w",
        solutionUci: "b8g8",
      },
    ],
  },
  {
    id: "mn2-03",
    mateIn: 2,
    steps: [
      {
        fen: "6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1",
        sideToMove: "w",
        solutionUci: "d1d8",
      },
      {
        // After Qd8+ and Assumed …Kh7
        fen: "3Q3k/5ppp/8/8/8/8/5PPP/6K1 w - - 2 2",
        sideToMove: "w",
        solutionUci: "d8h4",
      },
    ],
  },
];
