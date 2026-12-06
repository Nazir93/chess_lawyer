import { describe, expect, it } from "vitest";
import { movesMatch, normalizeUci } from "./solution.js";

describe("solution match (spec 0055)", () => {
  it("normalizes case and dashes", () => {
    expect(normalizeUci(" D1-D8 ")).toBe("d1d8");
  });

  it("matches exact UCI", () => {
    expect(movesMatch("d1d8", "d1d8")).toBe(true);
    expect(movesMatch("d1d7", "d1d8")).toBe(false);
  });

  it("requires explicit promotion letter", () => {
    expect(movesMatch("e7e8q", "e7e8q")).toBe(true);
    expect(movesMatch("e7e8", "e7e8q")).toBe(false);
    expect(movesMatch("e7e8n", "e7e8q")).toBe(false);
  });
});
