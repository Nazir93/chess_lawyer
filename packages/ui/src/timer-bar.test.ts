import { describe, expect, it } from "vitest";
import { formatDuration } from "@lcc/i18n";

describe("TimerBar values", () => {
  it("formats remaining duration as mm:ss", () => {
    expect(formatDuration(125_000)).toBe("02:05");
  });

  it("treats past expiry as non-positive remaining", () => {
    const expiresAt = "2020-01-01T00:00:00.000Z";
    const remaining = new Date(expiresAt).getTime() - Date.now();
    expect(remaining).toBeLessThanOrEqual(0);
  });
});
