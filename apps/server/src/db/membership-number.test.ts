import { describe, expect, it } from "vitest";
import { formatMembershipNumber } from "./membership-number.js";

describe("formatMembershipNumber", () => {
  it("pads to four digits by default", () => {
    expect(formatMembershipNumber(1)).toBe("LCC-0001");
    expect(formatMembershipNumber(42)).toBe("LCC-0042");
  });

  it("expands width after 9999", () => {
    expect(formatMembershipNumber(10000)).toBe("LCC-10000");
  });
});
