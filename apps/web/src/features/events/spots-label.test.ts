import { describe, expect, it } from "vitest";
import { spotsLabel, spotsRemainingLabel } from "./spots-label.js";

describe("spotsLabel", () => {
  it("unlimited when capacity null", () => {
    expect(spotsLabel({ capacity: null, registeredCount: 3 })).toMatch(/без огранич/i);
  });

  it("occupied / total for list cards (S08)", () => {
    expect(spotsLabel({ capacity: 16, registeredCount: 10 })).toMatch(/10\/16/);
  });
});

describe("spotsRemainingLabel", () => {
  it("remaining free seats for S09", () => {
    expect(spotsRemainingLabel({ capacity: 16, registeredCount: 10 })).toMatch(/6/);
  });
});
