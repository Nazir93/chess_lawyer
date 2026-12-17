import { describe, expect, it } from "vitest";
import { pickActorLabel } from "./actor-label.js";

describe("pickActorLabel (0079 AC-1)", () => {
  it("prefers display name", () => {
    expect(
      pickActorLabel({
        displayName: "Анна",
        membershipNumber: "LCC-0001",
      }),
    ).toBe("Анна");
  });

  it("falls back to membership number", () => {
    expect(
      pickActorLabel({
        displayName: null,
        membershipNumber: "LCC-0002",
      }),
    ).toBe("LCC-0002");
  });

  it("returns null when nothing useful", () => {
    expect(
      pickActorLabel({
        displayName: "  ",
        membershipNumber: null,
      }),
    ).toBeNull();
  });
});
