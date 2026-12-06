import { describe, expect, it } from "vitest";
import { canTransition } from "./lead-status.js";

describe("canTransition", () => {
  it("allows new → contacted → invited", () => {
    expect(canTransition("new", "contacted")).toBe(true);
    expect(canTransition("contacted", "invited")).toBe(true);
  });

  it("blocks terminal reverse", () => {
    expect(canTransition("invited", "new")).toBe(false);
    expect(canTransition("declined", "contacted")).toBe(false);
    expect(canTransition("spam", "new")).toBe(false);
  });

  it("allows same status (noop)", () => {
    expect(canTransition("new", "new")).toBe(true);
  });
});
