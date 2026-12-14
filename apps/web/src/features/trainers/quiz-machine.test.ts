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
    expect(state.firstTryIds).toEqual([items[0]!.id]);
    expect(state.solvedIds).toEqual([items[0]!.id]);
    expect(state.index).toBe(1);
    state = reduceQuiz(state, {
      type: "answer",
      choiceIndex: items[1]!.correctIndex,
      atMs: 2,
    });
    expect(state.status).toBe("finished");
    expect(state.firstTryIds).toEqual([items[0]!.id, items[1]!.id]);
  });

  it("keeps index on wrong and clears flash after later correct", () => {
    let state = reduceQuiz(createIdleQuiz(), {
      type: "start",
      items: QUIZ_BANK,
      atMs: 0,
    });
    const item = QUIZ_BANK[0]!;
    const wrong = (item.correctIndex + 1) % item.choiceKeys.length;
    state = reduceQuiz(state, { type: "answer", choiceIndex: wrong, atMs: 5 });
    expect(state.index).toBe(0);
    expect(state.missedCurrent).toBe(true);
    expect(state.lastWrongAtMs).toBe(5);
    state = reduceQuiz(state, {
      type: "answer",
      choiceIndex: item.correctIndex,
      atMs: 6,
    });
    expect(state.index).toBe(1);
    expect(state.lastWrongAtMs).toBeNull();
    expect(state.missedCurrent).toBe(false);
    expect(state.firstTryIds).toEqual([]);
    expect(state.solvedIds).toEqual([item.id]);
  });

  it("skip last item finishes with skippedIds", () => {
    let state = reduceQuiz(createIdleQuiz(), {
      type: "start",
      items: QUIZ_BANK.slice(0, 1),
      atMs: 0,
    });
    state = reduceQuiz(state, { type: "skip", atMs: 1 });
    expect(state.status).toBe("finished");
    expect(state.skippedIds).toEqual([QUIZ_BANK[0]!.id]);
  });

  it("skip, quit, restart clears lists; ignores events when not running", () => {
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
    expect(state.solvedIds).toEqual([]);
    expect(state.firstTryIds).toEqual([]);
    expect(state.skippedIds).toEqual([]);

    const idle = createIdleQuiz();
    expect(reduceQuiz(idle, { type: "skip", atMs: 0 })).toBe(idle);
    expect(reduceQuiz(idle, { type: "answer", choiceIndex: 0, atMs: 0 })).toBe(idle);
    expect(reduceQuiz(idle, { type: "quit", atMs: 0 })).toBe(idle);

    const empty = reduceQuiz(createIdleQuiz(), {
      type: "start",
      items: [],
      atMs: 0,
    });
    expect(empty.status).toBe("finished");
    expect(reduceQuiz(empty, { type: "skip", atMs: 1 })).toEqual(empty);
  });
});

describe("QUIZ_BANK (spec 0060)", () => {
  it("has at least five well formed items with unique ids and four choices", () => {
    expect(QUIZ_BANK.length).toBeGreaterThanOrEqual(5);
    const ids = new Set<string>();
    for (const q of QUIZ_BANK) {
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);
      expect(q.choiceKeys).toHaveLength(4);
      expect(new Set(q.choiceKeys).size).toBe(4);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.choiceKeys.length);
      expect(q.promptKey.startsWith("trainers.quizItems.")).toBe(true);
    }
  });
});
