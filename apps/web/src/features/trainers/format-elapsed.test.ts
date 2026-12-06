import { describe, expect, it } from "vitest";
import { formatElapsedMs } from "./format-elapsed.js";

describe("formatElapsedMs", () => {
  it("formats mm:ss", () => {
    expect(formatElapsedMs(0)).toBe("0:00");
    expect(formatElapsedMs(65_000)).toBe("1:05");
  });
});
