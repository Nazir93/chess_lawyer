import { describe, expect, it } from "vitest";
import {
  nextWaitlistPosition,
  offerExpiresAt,
  shouldBroadcastOffers,
} from "./waitlist.js";

describe("waitlist helpers", () => {
  it("caps offer expiry at cutoff", () => {
    const now = new Date("2030-01-01T10:00:00.000Z");
    const cutoff = new Date("2030-01-01T16:00:00.000Z");
    expect(
      offerExpiresAt({ now, cutoffAt: cutoff, offerHours: 12 }).toISOString(),
    ).toBe(cutoff.toISOString());
  });

  it("uses BR10 hours when before cutoff", () => {
    const now = new Date("2030-01-01T10:00:00.000Z");
    const cutoff = new Date("2030-01-03T10:00:00.000Z");
    expect(
      offerExpiresAt({ now, cutoffAt: cutoff, offerHours: 12 }).toISOString(),
    ).toBe("2030-01-01T22:00:00.000Z");
  });

  it("broadcasts when within 2 hours of cutoff", () => {
    const cutoff = new Date("2030-01-01T12:00:00.000Z");
    expect(
      shouldBroadcastOffers({
        now: new Date("2030-01-01T10:30:00.000Z"),
        cutoffAt: cutoff,
      }),
    ).toBe(true);
    expect(
      shouldBroadcastOffers({
        now: new Date("2030-01-01T08:00:00.000Z"),
        cutoffAt: cutoff,
      }),
    ).toBe(false);
  });

  it("increments waitlist position", () => {
    expect(nextWaitlistPosition(null)).toBe(1);
    expect(nextWaitlistPosition(3)).toBe(4);
  });
});
