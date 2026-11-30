import { describe, expect, it } from "vitest";
import { isFailCounterBlocked, nextFailCounts } from "./fail-counter.js";

describe("fail-counter (BR03)", () => {
  it("blocks on the 6th failure when maxFails is 5 (user key)", () => {
    expect(isFailCounterBlocked({ userFails: 5, ipFails: 0, maxFails: 5 })).toBe(true);
  });

  it("blocks when IP key alone reaches maxFails", () => {
    expect(isFailCounterBlocked({ userFails: 0, ipFails: 5, maxFails: 5 })).toBe(true);
  });

  it("allows when both keys are under the limit", () => {
    expect(isFailCounterBlocked({ userFails: 4, ipFails: 4, maxFails: 5 })).toBe(false);
  });

  it("increments both counters on a recorded failure", () => {
    expect(nextFailCounts({ userFails: 2, ipFails: 1 })).toEqual({
      userFails: 3,
      ipFails: 2,
    });
  });
});
