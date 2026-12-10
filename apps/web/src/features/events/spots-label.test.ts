import { describe, expect, it } from "vitest";
import { spotsLabel } from "./spots-label.js";

describe("spotsLabel", () => {
  it("unlimited when capacity null", () => {
    expect(spotsLabel({ capacity: null, registeredCount: 3 })).toMatch(/без огранич/i);
  });

  it("remaining seats when capacity set", () => {
    expect(spotsLabel({ capacity: 16, registeredCount: 10 })).toMatch(/6/);
  });
});
