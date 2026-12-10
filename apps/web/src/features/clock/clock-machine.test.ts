import { describe, expect, it } from "vitest";
import {
  TAP_DEBOUNCE_MS,
  createInitialClockState,
  liveRemaining,
  pauseForLeave,
  reduceClock,
} from "./clock-machine.js";

describe("clockMachine", () => {
  // covers: AC-5 start without increment
  it("starts from idle on tap without adding increment", () => {
    const t0 = 1_000;
    let s = createInitialClockState("5+3");
    s = reduceClock(s, { type: "tap", side: "bottom" }, t0);
    expect(s.status).toBe("running");
    expect(s.activeSide).toBe("bottom");
    expect(s.remainingMs.bottom).toBe(5 * 60_000);
    expect(s.startedAtPerf).toBe(t0);
  });

  // covers: AC-5 switch + Fischer increment
  it("switches sides and adds increment to the side that moved", () => {
    const t0 = 1_000;
    let s = createInitialClockState("5+3");
    s = reduceClock(s, { type: "tap", side: "bottom" }, t0);
    s = reduceClock(s, { type: "tap", side: "bottom" }, t0 + 2_000);
    expect(s.activeSide).toBe("top");
    expect(s.remainingMs.bottom).toBe(5 * 60_000 - 2_000 + 3_000);
    expect(s.remainingMs.top).toBe(5 * 60_000);
    expect(s.startedAtPerf).toBe(t0 + 2_000);
  });

  // covers: AC-5 ignore inactive
  it("ignores tap on inactive side", () => {
    const t0 = 1_000;
    let s = createInitialClockState("5+3");
    s = reduceClock(s, { type: "tap", side: "bottom" }, t0);
    const before = s;
    s = reduceClock(s, { type: "tap", side: "top" }, t0 + 500);
    expect(s).toEqual(before);
  });

  // covers: AC-5 debounce
  it("debounces rapid taps on active side", () => {
    const t0 = 1_000;
    let s = createInitialClockState("5+3");
    s = reduceClock(s, { type: "tap", side: "bottom" }, t0);
    s = reduceClock(s, { type: "tap", side: "bottom" }, t0 + TAP_DEBOUNCE_MS - 1);
    expect(s.activeSide).toBe("bottom");
  });

  // covers: AC-5 pause commit / resume new anchor
  it("pause commits elapsed and resume sets a new anchor", () => {
    const t0 = 1_000;
    let s = createInitialClockState("5+3");
    s = reduceClock(s, { type: "tap", side: "bottom" }, t0);
    s = reduceClock(s, { type: "pause" }, t0 + 4_000);
    expect(s.status).toBe("paused");
    expect(s.remainingMs.bottom).toBe(5 * 60_000 - 4_000);
    expect(s.startedAtPerf).toBeNull();
    s = reduceClock(s, { type: "resume" }, t0 + 10_000);
    expect(s.status).toBe("running");
    expect(s.startedAtPerf).toBe(t0 + 10_000);
    expect(s.remainingMs.bottom).toBe(5 * 60_000 - 4_000);
  });

  // covers: AC-5 flag before increment on late tap
  it("flags on tap when already at zero before adding increment", () => {
    let s = createInitialClockState("5+3");
    s = reduceClock(s, { type: "tap", side: "bottom" }, 0);
    s = {
      ...s,
      remainingMs: { top: 60_000, bottom: 100 },
      startedAtPerf: 0,
    };
    s = reduceClock(s, { type: "tap", side: "bottom" }, 200);
    expect(s.status).toBe("finished");
    expect(s.flaggedSide).toBe("bottom");
    expect(s.remainingMs.bottom).toBe(0);
  });

  // covers: AC-5 flag only from running
  it("flags when active side reaches zero on tick", () => {
    let s = createInitialClockState("1+0");
    s = reduceClock(s, { type: "tap", side: "top" }, 0);
    s = {
      ...s,
      remainingMs: { top: 500, bottom: 60_000 },
      startedAtPerf: 0,
    };
    s = reduceClock(s, { type: "tick" }, 600);
    expect(s.status).toBe("finished");
    expect(s.flaggedSide).toBe("top");
  });

  // covers: AC-5 no flag from paused
  it("does not flag while paused even if remaining is zero", () => {
    let s = createInitialClockState("1+0");
    s = reduceClock(s, { type: "tap", side: "bottom" }, 0);
    s = reduceClock(s, { type: "pause" }, 100);
    s = { ...s, remainingMs: { ...s.remainingMs, bottom: 0 }, status: "paused" };
    const next = reduceClock(s, { type: "tick" }, 1_000);
    expect(next.status).toBe("paused");
  });

  // covers: AC-5 reset keeps opponent
  it("reset restores control and keeps opponent", () => {
    let s = createInitialClockState("5+3");
    s = reduceClock(
      s,
      {
        type: "setOpponent",
        opponent: {
          userId: "11111111-1111-1111-1111-111111111111",
          displayName: "Иван",
          avatarUrl: null,
        },
      },
      0,
    );
    s = reduceClock(s, { type: "tap", side: "bottom" }, 0);
    s = reduceClock(s, { type: "pause" }, 1_000);
    s = reduceClock(s, { type: "reset" }, 2_000);
    expect(s.status).toBe("idle");
    expect(s.remainingMs.bottom).toBe(5 * 60_000);
    expect(s.opponent?.displayName).toBe("Иван");
  });

  // covers: AC-5 leave pauses
  it("pauseForLeave commits running time", () => {
    let s = createInitialClockState("5+3");
    s = reduceClock(s, { type: "tap", side: "bottom" }, 0);
    s = pauseForLeave(s, 3_000);
    expect(s.status).toBe("paused");
    expect(s.remainingMs.bottom).toBe(5 * 60_000 - 3_000);
  });

  // covers: AC-5 live remaining from anchor
  it("liveRemaining subtracts elapsed while running", () => {
    let s = createInitialClockState("5+3");
    s = reduceClock(s, { type: "tap", side: "bottom" }, 100);
    expect(liveRemaining(s, 100 + 1_500).bottom).toBe(5 * 60_000 - 1_500);
  });

  // covers: 0063 custom control
  it("setCustomControl applies clamped Fischer control", () => {
    let s = createInitialClockState("5+3");
    s = reduceClock(
      s,
      { type: "setCustomControl", baseMinutes: 7, incrementSeconds: 2 },
      0,
    );
    expect(s.presetId).toBe("custom");
    expect(s.control).toEqual({ baseMs: 7 * 60_000, incrementMs: 2_000 });
    expect(s.remainingMs.top).toBe(7 * 60_000);
  });

  it("setCustomControl rejects out of range and keeps state", () => {
    const s = createInitialClockState("5+3");
    const next = reduceClock(
      s,
      { type: "setCustomControl", baseMinutes: 0, incrementSeconds: 2 },
      0,
    );
    expect(next).toEqual(s);
  });

  it("reset keeps custom control values", () => {
    let s = createInitialClockState("5+3");
    s = reduceClock(
      s,
      { type: "setCustomControl", baseMinutes: 12, incrementSeconds: 5 },
      0,
    );
    s = reduceClock(s, { type: "tap", side: "bottom" }, 0);
    s = reduceClock(s, { type: "pause" }, 1_000);
    s = reduceClock(s, { type: "reset" }, 2_000);
    expect(s.presetId).toBe("custom");
    expect(s.remainingMs.bottom).toBe(12 * 60_000);
    expect(s.control.incrementMs).toBe(5_000);
  });
});
