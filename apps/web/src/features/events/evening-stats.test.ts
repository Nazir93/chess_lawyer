import { describe, expect, it } from "vitest";
import { formatColorScore, formatHalfPoints } from "./evening-stats.js";

describe("formatHalfPoints", () => {
  it("renders halves with ½", () => {
    expect(formatHalfPoints(22.5)).toBe("22½");
    expect(formatHalfPoints(0.5)).toBe("½");
    expect(formatHalfPoints(20)).toBe("20");
  });
});

describe("formatColorScore", () => {
  it("joins white and black", () => {
    expect(formatColorScore(22.5, 20.5)).toBe("22½ : 20½");
  });
});
