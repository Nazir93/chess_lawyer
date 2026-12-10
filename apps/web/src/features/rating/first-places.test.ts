import { describe, expect, it } from "vitest";
import { countFirstPlaces } from "./first-places.js";

describe("countFirstPlaces (S13 medals)", () => {
  it("counts only place 1", () => {
    expect(countFirstPlaces([1, 2, 1, null, 3])).toBe(2);
  });

  it("returns 0 when none", () => {
    expect(countFirstPlaces([2, 3, undefined])).toBe(0);
  });

  it("returns 0 for an empty list", () => {
    expect(countFirstPlaces([])).toBe(0);
  });
});
