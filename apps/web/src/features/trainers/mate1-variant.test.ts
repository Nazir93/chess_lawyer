import { describe, expect, it } from "vitest";
import { createIdleSprint, currentPuzzle, reduceSprint } from "./sprint-machine.js";
import type { Puzzle } from "./types.js";

/** Mate in 1 reuses the sprint reducer without requiring a visible timer. */
describe("mate in 1 via sprint machine (spec 0056)", () => {
  const bank: Puzzle[] = [
    {
      id: "m1",
      fen: "6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1",
      sideToMove: "w",
      solutionUci: "d1d8",
    },
    {
      id: "m2",
      fen: "7k/6pp/8/8/8/8/8/1R4K1 w - - 0 1",
      sideToMove: "w",
      solutionUci: "b1b8",
    },
  ];

  it("advances on correct without caring about elapsed display", () => {
    let state = reduceSprint(createIdleSprint(), {
      type: "start",
      puzzles: bank,
      atMs: 0,
    });
    expect(currentPuzzle(state)?.id).toBe("m1");
    state = reduceSprint(state, { type: "attempt", uci: "d1d8", atMs: 10 });
    expect(state.solvedIds).toEqual(["m1"]);
    expect(currentPuzzle(state)?.id).toBe("m2");
    state = reduceSprint(state, { type: "skip", atMs: 20 });
    expect(state.status).toBe("finished");
    expect(state.skippedIds).toEqual(["m2"]);
  });
});
