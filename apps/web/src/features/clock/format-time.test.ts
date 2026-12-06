import { describe, expect, it } from "vitest";
import { formatClockMs } from "./format-time.js";

describe("formatClockMs", () => {
  it("ceils full minutes so 5:00 shows at start", () => {
    expect(formatClockMs(5 * 60_000)).toBe("5:00");
    expect(formatClockMs(5 * 60_000 - 1)).toBe("5:00");
  });

  it("shows tenths under ten seconds", () => {
    expect(formatClockMs(9_100)).toBe("9.1");
    expect(formatClockMs(500)).toBe("0.5");
  });

  it("uses h:mm:ss at one hour and above", () => {
    expect(formatClockMs(3_600_000)).toBe("1:00:00");
  });

  it("shows zero when flagged", () => {
    expect(formatClockMs(0)).toBe("0:00");
  });
});
