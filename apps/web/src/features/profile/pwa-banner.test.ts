import { describe, expect, it } from "vitest";
import { shouldShowPwaBanner } from "./pwa-banner.js";

describe("shouldShowPwaBanner (S15 / P02)", () => {
  it("shows when not installed and not dismissed", () => {
    expect(shouldShowPwaBanner({ standalone: false, dismissed: false })).toBe(true);
  });

  it("hides when already standalone", () => {
    expect(shouldShowPwaBanner({ standalone: true, dismissed: false })).toBe(false);
  });

  it("hides when dismissed on server", () => {
    expect(shouldShowPwaBanner({ standalone: false, dismissed: true })).toBe(false);
  });
});
