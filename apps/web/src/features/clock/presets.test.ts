import { describe, expect, it } from "vitest";
import {
  clampBaseMinutes,
  clampIncrementSeconds,
  controlFromCustom,
  formatControlLabel,
} from "./presets.js";

describe("clock custom control clamps (spec 0063)", () => {
  it("clamps base minutes to Assumed 1..180", () => {
    expect(clampBaseMinutes(1)).toBe(1);
    expect(clampBaseMinutes(180)).toBe(180);
    expect(clampBaseMinutes(0)).toBeNull();
    expect(clampBaseMinutes(181)).toBeNull();
    expect(clampBaseMinutes(Number.NaN)).toBeNull();
  });

  it("clamps increment seconds to Assumed 0..60", () => {
    expect(clampIncrementSeconds(0)).toBe(0);
    expect(clampIncrementSeconds(60)).toBe(60);
    expect(clampIncrementSeconds(-1)).toBeNull();
    expect(clampIncrementSeconds(61)).toBeNull();
  });

  it("builds control from custom minutes and seconds", () => {
    expect(controlFromCustom(7, 2)).toEqual({
      baseMs: 7 * 60_000,
      incrementMs: 2_000,
    });
    expect(controlFromCustom(0, 2)).toBeNull();
    expect(formatControlLabel({ baseMs: 7 * 60_000, incrementMs: 2_000 })).toBe(
      "7'+2\"",
    );
  });
});
