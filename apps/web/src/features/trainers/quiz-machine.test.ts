import { describe, expect, it } from "vitest";
import { QUIZ_BANK } from "./quiz-bank.js";
import { createIdleQuiz, currentItem, reduceQuiz } from "./quiz-machine.js";

describe("quiz machine (spec 0060)", () => {
  it("advances on correct and finishes on last", () => {
    const items = QUIZ_BANK.slice(0, 2);
    let state = reduceQuiz(createIdleQuiz(), {
      type: "start",
      items,
      atMs: 0,
    });
    expect(currentItem(state)?.id).toBe(items[0]!.id);
    state = reduceQuiz(state, {
      type: "answer",
      choiceIndex: items[0]!.correctIndex,
      atMs: 1,
    });
    expect(state.solvedIds).toEqual([items[0]!.id]);
    expect(state.index).toBe(1);
    state = reduceQuiz(state, {
      type: "answer",
      choiceIndex: items[1]!.correctIndex,
      atMs: 2,
    });
    expect(state.status).toBe("finished");
    expect(state.solvedIds).toEqual([items[0]!.id, items[1]!.id]);
  });

  it("keeps index on wrong", () => {
    let state = reduceQuiz(createIdleQuiz(), {
      type: "start",
      items: QUIZ_BANK,
      atMs: 0,
    });
    const wrong = (QUIZ_BANK[0]!.correctIndex + 1) % QUIZ_BANK[0]!.choices.length;
    state = reduceQuiz(state, { type: "answer", choiceIndex: wrong, atMs: 5 });
    expect(state.index).toBe(0);
    expect(state.lastWrongAtMs).toBe(5);
  });

  it("skip, quit, restart, empty bank", () => {
    let state = reduceQuiz(createIdleQuiz(), {
      type: "start",
      items: QUIZ_BANK.slice(0, 2),
      atMs: 0,
    });
    state = reduceQuiz(state, { type: "skip", atMs: 1 });
    expect(state.skippedIds).toEqual([QUIZ_BANK[0]!.id]);
    state = reduceQuiz(state, { type: "quit", atMs: 2 });
    expect(state.status).toBe("finished");
    state = reduceQuiz(state, { type: "restart", atMs: 3 });
    expect(state.status).toBe("running");
    expect(state.index).toBe(0);

    const empty = reduceQuiz(createIdleQuiz(), {
      type: "start",
      items: [],
      atMs: 0,
    });
    expect(empty.status).toBe("finished");
  });
});

describe("QUIZ_BANK (spec 0060)", () => {
  it("has at least five well formed items", () => {
    expect(QUIZ_BANK.length).toBeGreaterThanOrEqual(5);
    for (const q of QUIZ_BANK) {
      expect(q.choices.length).toBeGreaterThanOrEqual(2);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.choices.length);
      expect(q.prompt.length).toBeGreaterThan(5);
    }
  });
});
