import { describe, expect, it } from "vitest";
import { MATE_N_BANK } from "./mate-n-bank.js";
import type { MateNPuzzle } from "./mate-n-types.js";
import { createIdleMateN, currentStep, reduceMateN } from "./mate-n-machine.js";

const bank: MateNPuzzle[] = MATE_N_BANK.slice(0, 2);

describe("mate-n machine (spec 0059)", () => {
  it("advances step on correct then solves on final ply", () => {
    let state = reduceMateN(createIdleMateN(), {
      type: "start",
      puzzles: bank,
      atMs: 0,
    });
    const first = bank[0]!;
    expect(currentStep(state)?.solutionUci).toBe(first.steps[0]!.solutionUci);
    state = reduceMateN(state, {
      type: "attempt",
      uci: first.steps[0]!.solutionUci,
      atMs: 1,
    });
    expect(state.stepIndex).toBe(1);
    expect(currentStep(state)?.fen).toBe(first.steps[1]!.fen);
    state = reduceMateN(state, {
      type: "attempt",
      uci: first.steps[1]!.solutionUci,
      atMs: 2,
    });
    expect(state.solvedIds).toEqual([first.id]);
    expect(state.puzzleIndex).toBe(1);
    expect(state.stepIndex).toBe(0);
  });

  it("finishes when the last puzzle is solved", () => {
    const one = [bank[0]!];
    let state = reduceMateN(createIdleMateN(), {
      type: "start",
      puzzles: one,
      atMs: 0,
    });
    state = reduceMateN(state, {
      type: "attempt",
      uci: one[0]!.steps[0]!.solutionUci,
      atMs: 1,
    });
    state = reduceMateN(state, {
      type: "attempt",
      uci: one[0]!.steps[1]!.solutionUci,
      atMs: 2,
    });
    expect(state.status).toBe("finished");
    expect(state.solvedIds).toEqual([one[0]!.id]);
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

  it("skip finishes when last puzzle skipped; quit and restart work", () => {
    let state = reduceMateN(createIdleMateN(), {
      type: "start",
      puzzles: bank,
      atMs: 0,
    });
    state = reduceMateN(state, { type: "skip", atMs: 1 });
    expect(state.skippedIds).toEqual([bank[0]!.id]);
    state = reduceMateN(state, { type: "skip", atMs: 2 });
    expect(state.status).toBe("finished");
    expect(state.skippedIds).toEqual([bank[0]!.id, bank[1]!.id]);

    state = reduceMateN(state, { type: "restart", atMs: 3 });
    expect(state.status).toBe("running");
    expect(state.puzzleIndex).toBe(0);
    state = reduceMateN(state, { type: "quit", atMs: 4 });
    expect(state.status).toBe("finished");
  });

  it("start with empty bank finishes immediately", () => {
    const state = reduceMateN(createIdleMateN(), {
      type: "start",
      puzzles: [],
      atMs: 0,
    });
    expect(state.status).toBe("finished");
  });
});
