import { describe, expect, it } from "vitest";
import {
  DEFAULT_VISIBILITY,
  mergeVisibilityFlags,
  normalizeVisibilityFlags,
} from "./visibility.js";

describe("visibility flags", () => {
  it("defaults Q03 values", () => {
    expect(normalizeVisibilityFlags({})).toEqual(DEFAULT_VISIBILITY);
    expect(normalizeVisibilityFlags(null).telegram).toBe(false);
    expect(normalizeVisibilityFlags(null).showInCatalog).toBe(true);
  });

  it("merges patches", () => {
    expect(mergeVisibilityFlags({}, { telegram: true, profession: true })).toEqual({
      ...DEFAULT_VISIBILITY,
      telegram: true,
      profession: true,
    });
  });
});
