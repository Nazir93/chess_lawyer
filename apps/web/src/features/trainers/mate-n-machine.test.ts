import { describe, expect, it } from "vitest";
import type { MateNPuzzle } from "./mate-n-types.js";
import { createIdleMateN, currentStep, reduceMateN } from "./mate-n-machine.js";

const bank: MateNPuzzle[] = [
  {
    id: "a",
    mateIn: 2,
    steps: [
      {
        fen: "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
        sideToMove: "w",
        solutionUci: "e1e8",
      },
      {
        fen: "4R2k/5ppp/8/8/8/8/5PPP/6K1 w - - 2 2",
        sideToMove: "w",
        solutionUci: "e8h8",
      },
    ],
  },
  {
    id: "b",
    mateIn: 2,
    steps: [
      {
        fen: "7k/6pp/8/8/8/8/6PP/1R4K1 w - - 0 1",
        sideToMove: "w",
        solutionUci: "b1b8",
      },
      {
        fen: "1R6/6kp/6p1/8/8/8/6PP/6K1 w - - 2 2",
        sideToMove: "w",
        solutionUci: "b8g8",
      },
    ],
  },
];

describe("mate-n machine (spec 0059)", () => {
  it("advances step on correct then solves on final ply", () => {
    let state = reduceMateN(createIdleMateN(), {
      type: "start",
      puzzles: bank,
      atMs: 0,
    });
    expect(currentStep(state)?.solutionUci).toBe("e1e8");
    state = reduceMateN(state, { type: "attempt", uci: "e1e8", atMs: 1 });
    expect(state.stepIndex).toBe(1);
    expect(currentStep(state)?.fen).toContain("4R2k");
    state = reduceMateN(state, { type: "attempt", uci: "e8h8", atMs: 2 });
    expect(state.solvedIds).toEqual(["a"]);
    expect(state.puzzleIndex).toBe(1);
    expect(state.stepIndex).toBe(0);
  });

  it("keeps position on wrong and records flash time", () => {
    let state = reduceMateN(createIdleMateN(), {
      type: "start",
      puzzles: bank,
      atMs: 0,
    });
    state = reduceMateN(state, { type: "attempt", uci: "a1a8", atMs: 5 });
    expect(state.stepIndex).toBe(0);
    expect(state.lastWrongAtMs).toBe(5);
    expect(state.puzzleIndex).toBe(0);
  });

  it("skip finishes when last puzzle skipped", () => {
    let state = reduceMateN(createIdleMateN(), {
      type: "start",
      puzzles: bank,
      atMs: 0,
    });
    state = reduceMateN(state, { type: "skip", atMs: 1 });
    expect(state.skippedIds).toEqual(["a"]);
    state = reduceMateN(state, { type: "skip", atMs: 2 });
    expect(state.status).toBe("finished");
    expect(state.skippedIds).toEqual(["a", "b"]);
  });
});
