import { describe, expect, it } from "vitest";
import { formatRatingDelta } from "./format.js";

describe("formatRatingDelta", () => {
  it("shows em dash when delta is null", () => {
    expect(formatRatingDelta(null)).toBe("—");
    expect(formatRatingDelta(undefined)).toBe("—");
  });

  it("keeps signed numbers via formatDelta", () => {
    expect(formatRatingDelta(20)).toMatch(/\+ ?20/);
    expect(formatRatingDelta(-20)).toMatch(/[−-] ?20/);
    expect(formatRatingDelta(0)).toBe("0");
  });
});
