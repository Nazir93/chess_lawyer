import { afterEach, describe, expect, it, vi } from "vitest";
import {
  appendRatingDelta,
  findOwnStanding,
  shareEveningResult,
  shouldShowShareEvening,
} from "./share-evening.js";

describe("findOwnStanding", () => {
  const rows = [
    { membershipNumber: "LCC-0001", place: 1, points: 3 },
    { membershipNumber: "LCC-0009", place: 4, points: 1.5 },
  ];

  it("returns the row matching membership number", () => {
    expect(findOwnStanding(rows, "LCC-0009")).toEqual(rows[1]);
  });

  it("returns null when no match or empty number", () => {
    expect(findOwnStanding(rows, "LCC-9999")).toBeNull();
    expect(findOwnStanding(rows, null)).toBeNull();
    expect(findOwnStanding(rows, undefined)).toBeNull();
  });
});

describe("shouldShowShareEvening", () => {
  const standings = {
    eventId: "e1",
    tournamentId: "t1",
    system: "swiss" as const,
    status: "published" as const,
    standings: [
      {
        memberId: "m1",
        membershipNumber: "LCC-0009",
        place: 2,
        points: 2,
        wins: 2,
        draws: 0,
        losses: 0,
        tiebreakScores: [],
      },
    ],
  };

  it("shows only for completed events with own standing", () => {
    expect(
      shouldShowShareEvening({ status: "completed" }, standings, {
        membershipNumber: "LCC-0009",
      }),
    ).toBe(true);
    expect(
      shouldShowShareEvening({ status: "published" }, standings, {
        membershipNumber: "LCC-0009",
      }),
    ).toBe(false);
    expect(
      shouldShowShareEvening({ status: "completed" }, standings, {
        membershipNumber: "LCC-0001",
      }),
    ).toBe(false);
    expect(shouldShowShareEvening({ status: "completed" }, standings, null)).toBe(
      false,
    );
  });
});

describe("appendRatingDelta", () => {
  it("appends delta line when present", () => {
    expect(appendRatingDelta("body", "+26")).toBe("body\n+26");
    expect(appendRatingDelta("body", null)).toBe("body");
  });
});

describe("shareEveningResult", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shares files when canShare allows them", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(true);
    vi.stubGlobal("navigator", { share, canShare });
    const result = await shareEveningResult(
      "hello",
      new Blob(["x"], { type: "image/png" }),
    );
    expect(result).toBe("shared");
    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "hello",
        files: expect.any(Array),
      }),
    );
  });

  it("falls back to text share when files are not allowed", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(false);
    vi.stubGlobal("navigator", { share, canShare });
    const result = await shareEveningResult(
      "hello",
      new Blob(["x"], { type: "image/png" }),
    );
    expect(result).toBe("shared");
    expect(share).toHaveBeenCalledWith({ text: "hello" });
  });

  it("copies when share is unavailable", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await expect(shareEveningResult("hello")).resolves.toBe("copied");
    expect(writeText).toHaveBeenCalledWith("hello");
  });

  it("returns cancelled on AbortError without copying", async () => {
    const share = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error("abort"), { name: "AbortError" }));
    const writeText = vi.fn();
    vi.stubGlobal("navigator", {
      share,
      clipboard: { writeText },
    });
    await expect(shareEveningResult("hello")).resolves.toBe("cancelled");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("returns failed when nothing is available", async () => {
    vi.stubGlobal("navigator", {});
    await expect(shareEveningResult("hello")).resolves.toBe("failed");
  });
});
