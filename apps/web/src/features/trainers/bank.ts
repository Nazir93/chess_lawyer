import type { Puzzle } from "./types.js";

/**
 * Assumed fictional mate-in-1 bank for Tracer Bullet (spec 0055).
 * Each row is a legal position; solutionUci is a legal mating move.
 * Replace with club-approved positions later; keep the same Puzzle shape.
 */
export const SPRINT_BANK: readonly Puzzle[] = [
  {
    id: "fic-01",
    fen: "6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1",
    sideToMove: "w",
    solutionUci: "d1d8",
    theme: "back-rank",
  },
  {
    id: "fic-02",
    fen: "7k/6pp/8/8/8/8/8/1R4K1 w - - 0 1",
    sideToMove: "w",
    solutionUci: "b1b8",
    theme: "back-rank",
  },
  {
    id: "fic-03",
    fen: "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
    sideToMove: "w",
    solutionUci: "e1e8",
    theme: "back-rank",
  },
  {
    id: "fic-04",
    fen: "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 1",
    sideToMove: "b",
    solutionUci: "d8h4",
    theme: "fools-mate",
  },
  {
    id: "fic-05",
    fen: "6k1/4Pppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
    sideToMove: "w",
    solutionUci: "e7e8q",
    theme: "promotion",
  },
  {
    id: "fic-06",
    fen: "5k2/8/5K2/8/8/8/8/7R w - - 0 1",
    sideToMove: "w",
    solutionUci: "h1h8",
    theme: "rook-mate",
  },
  {
    id: "fic-07",
    fen: "8/8/8/8/8/2K5/8/k6Q w - - 0 1",
    sideToMove: "w",
    solutionUci: "h1b1",
    theme: "queen-mate",
  },
  {
    id: "fic-08",
    fen: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1",
    sideToMove: "w",
    solutionUci: "a1a8",
    theme: "back-rank",
  },
  {
    id: "fic-09",
    fen: "7k/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
    sideToMove: "w",
    solutionUci: "e1e8",
    theme: "back-rank",
  },
  {
    id: "fic-10",
    fen: "4k3/8/3K4/8/8/8/8/4R3 w - - 0 1",
    sideToMove: "w",
    solutionUci: "e1e8",
    theme: "rook-mate",
  },
  {
    id: "fic-11",
    fen: "2k5/8/2K5/1R6/8/8/8/8 w - - 0 1",
    sideToMove: "w",
    solutionUci: "b5b8",
    theme: "opposition",
  },
  {
    id: "fic-12",
    fen: "6k1/5ppp/8/8/8/8/4QPPP/6K1 w - - 0 1",
    sideToMove: "w",
    solutionUci: "e2e8",
    theme: "back-rank",
  },
] as const;

export function sprintPuzzleCount(): number {
  return SPRINT_BANK.length;
}
