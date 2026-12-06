import { describe, expect, it } from "vitest";
import type { Puzzle } from "./types.js";
import {
  createIdleSprint,
  currentPuzzle,
  elapsedMs,
  reduceSprint,
} from "./sprint-machine.js";

const bank: Puzzle[] = [
  {
    id: "a",
    fen: "6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1",
    sideToMove: "w",
    solutionUci: "d1d8",
  },
  {
    id: "b",
    fen: "k7/8/1K6/8/8/8/8/R7 w - - 0 1",
    sideToMove: "w",
    solutionUci: "a1a8",
  },
];

describe("sprint machine (spec 0055)", () => {
  it("starts, advances on correct, finishes after last", () => {
    let state = reduceSprint(createIdleSprint(), {
      type: "start",
      puzzles: bank,
      atMs: 1000,
    });
    expect(state.status).toBe("running");
    expect(currentPuzzle(state)?.id).toBe("a");

    state = reduceSprint(state, { type: "attempt", uci: "d1d7", atMs: 1100 });
    expect(state.puzzleIndex).toBe(0);
    expect(state.lastWrongAtMs).toBe(1100);

    state = reduceSprint(state, { type: "attempt", uci: "d1d8", atMs: 1200 });
    expect(state.solvedIds).toEqual(["a"]);
    expect(state.puzzleIndex).toBe(1);

    state = reduceSprint(state, { type: "attempt", uci: "a1a8", atMs: 2000 });
    expect(state.status).toBe("finished");
    expect(state.solvedIds).toEqual(["a", "b"]);
    expect(elapsedMs(state, 9999)).toBe(1000);
  });

  it("skip counts and can finish via quit", () => {
    let state = reduceSprint(createIdleSprint(), {
      type: "start",
      puzzles: bank,
      atMs: 0,
    });
    state = reduceSprint(state, { type: "skip", atMs: 50 });
    expect(state.skippedIds).toEqual(["a"]);
    expect(state.puzzleIndex).toBe(1);
    state = reduceSprint(state, { type: "quit", atMs: 80 });
    expect(state.status).toBe("finished");
    expect(state.solvedIds).toEqual([]);
  });
});
