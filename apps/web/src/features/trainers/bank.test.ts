import { describe, expect, it } from "vitest";
import { SPRINT_BANK } from "./bank.js";
import { parseFenBoard, sideFromFen, squareToAlgebraic } from "./fen.js";
import { normalizeUci } from "./solution.js";

/** Light sanity: FEN parses, side matches, solution squares exist on board. */
describe("sprint bank sanity (spec 0055)", () => {
  it("has 8–15 puzzles with consistent FEN and UCI", () => {
    expect(SPRINT_BANK.length).toBeGreaterThanOrEqual(8);
    expect(SPRINT_BANK.length).toBeLessThanOrEqual(15);

    for (const puzzle of SPRINT_BANK) {
      const board = parseFenBoard(puzzle.fen);
      expect(sideFromFen(puzzle.fen)).toBe(puzzle.sideToMove);
      const uci = normalizeUci(puzzle.solutionUci);
      expect(uci.length).toBeGreaterThanOrEqual(4);
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const fromFile = "abcdefgh".indexOf(from[0] ?? "");
      const fromRank = Number(from[1]);
      const toFile = "abcdefgh".indexOf(to[0] ?? "");
      const toRank = Number(to[1]);
      expect(fromFile).toBeGreaterThanOrEqual(0);
      expect(toFile).toBeGreaterThanOrEqual(0);
      expect(fromRank).toBeGreaterThanOrEqual(1);
      expect(toRank).toBeGreaterThanOrEqual(1);
      const piece = board[8 - fromRank]?.[fromFile] ?? null;
      expect(piece, `${puzzle.id} empty from ${from}`).toBeTruthy();
      const color = piece === piece!.toUpperCase() ? "w" : "b";
      expect(color).toBe(puzzle.sideToMove);
      expect(squareToAlgebraic(fromFile, 8 - fromRank)).toBe(from);
      if (uci.length === 5) {
        expect(["q", "r", "b", "n"]).toContain(uci[4]);
        expect(piece!.toLowerCase()).toBe("p");
      }
    }
  });
});
