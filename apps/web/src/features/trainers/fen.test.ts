import { describe, expect, it } from "vitest";
import { parseFenBoard, sideFromFen, squareToAlgebraic } from "./fen.js";

describe("fen helpers", () => {
  it("parses placement and side", () => {
    const fen = "6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1";
    const board = parseFenBoard(fen);
    expect(board[0]?.[6]).toBe("k");
    expect(board[7]?.[3]).toBe("Q");
    expect(sideFromFen(fen)).toBe("w");
    expect(squareToAlgebraic(3, 7)).toBe("d1");
  });
});
