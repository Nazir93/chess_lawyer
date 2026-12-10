/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from "vitest";
import { createInitialClockState, reduceClock } from "./clock-machine.js";
import { loadClock, persistClock } from "./storage.js";

describe("clock sessionStorage", () => {
  // covers: AC-7 restore rules
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("stores running as paused and restores remaining", () => {
    let s = createInitialClockState("5+3");
    s = reduceClock(s, { type: "tap", side: "bottom" }, 0);
    s = reduceClock(s, { type: "pause" }, 5_000);
    persistClock({ ...s, status: "running", startedAtPerf: 5_000 });
    const loaded = loadClock();
    expect(loaded?.status).toBe("paused");
    expect(loaded?.remainingMs.bottom).toBe(5 * 60_000 - 5_000);
    expect(loaded?.startedAtPerf).toBeNull();
  });

  it("does not restore finished sessions", () => {
    let s = createInitialClockState("1+0");
    s = {
      ...s,
      status: "finished",
      flaggedSide: "top",
      remainingMs: { top: 0, bottom: 30_000 },
    };
    persistClock(s);
    expect(loadClock()).toBeNull();
  });

  it("keeps opponent on restore", () => {
    let s = createInitialClockState("5+3");
    s = reduceClock(
      s,
      {
        type: "setOpponent",
        opponent: {
          userId: "22222222-2222-2222-2222-222222222222",
          displayName: "Анна",
          avatarUrl: null,
        },
      },
      0,
    );
    persistClock(s);
    expect(loadClock()?.opponent?.displayName).toBe("Анна");
  });

  it("restores custom control (spec 0063)", () => {
    let s = createInitialClockState("5+3");
    s = reduceClock(
      s,
      { type: "setCustomControl", baseMinutes: 9, incrementSeconds: 1 },
      0,
    );
    persistClock(s);
    const loaded = loadClock();
    expect(loaded?.presetId).toBe("custom");
    expect(loaded?.control).toEqual({ baseMs: 9 * 60_000, incrementMs: 1_000 });
    expect(loaded?.remainingMs.top).toBe(9 * 60_000);
  });
});
