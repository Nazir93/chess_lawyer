import { describe, expect, it } from "vitest";
import {
  buildRatingHistogram,
  buildStrengthScatter,
  preEventRating,
  ratingBand,
} from "./evening-charts.js";

describe("evening charts (spec 0061 / 0062)", () => {
  it("maps ratings into Assumed bands", () => {
    expect(ratingBand(null)).toBe("novice");
    expect(ratingBand(undefined)).toBe("novice");
    expect(ratingBand(1100)).toBe("novice");
    expect(ratingBand(1200)).toBe("r1200");
    expect(ratingBand(1399)).toBe("r1200");
    expect(ratingBand(1400)).toBe("r1400");
    expect(ratingBand(1600)).toBe("r1600");
    expect(ratingBand(1800)).toBe("r1800");
  });

  it("prefers ledger preEventRating over current rating (0062)", () => {
    expect(preEventRating({ rating: 1480, preEventRating: 1500 })).toBe(1500);
    expect(preEventRating({ rating: 1500, preEventRating: null })).toBe(1500);
    expect(preEventRating({ rating: 1500 })).toBe(1500);
    expect(preEventRating({ rating: null, preEventRating: 1200 })).toBe(1200);
    expect(preEventRating({ rating: null, preEventRating: null })).toBe(null);
    expect(preEventRating({ rating: 1500, preEventRating: Number.NaN })).toBe(1500);
  });

  it("counts histogram buckets using pre-event rating", () => {
    const bands = buildRatingHistogram([
      { rating: null, points: 1, wins: 1, draws: 0, losses: 0 },
      { rating: 1250, points: 1, wins: 1, draws: 0, losses: 0 },
      { rating: 1250, points: 0, wins: 0, draws: 0, losses: 1 },
      // current 1480 after later events; ledger oldRating 1500 → r1400
      {
        rating: 1480,
        preEventRating: 1500,
        points: 2,
        wins: 2,
        draws: 0,
        losses: 0,
      },
      { rating: 1900, points: 3, wins: 3, draws: 0, losses: 0 },
    ]);
    expect(bands.find((b) => b.id === "novice")?.count).toBe(1);
    expect(bands.find((b) => b.id === "r1200")?.count).toBe(2);
    expect(bands.find((b) => b.id === "r1400")?.count).toBe(1);
    expect(bands.find((b) => b.id === "r1800")?.count).toBe(1);
  });

  it("scatter uses pre-event rating and requires at least 3 games", () => {
    const points = buildStrengthScatter([
      { rating: 1400, points: 2, wins: 2, draws: 0, losses: 0 },
      {
        rating: 1480,
        preEventRating: 1500,
        points: 2,
        wins: 1,
        draws: 2,
        losses: 0,
      },
      { rating: null, points: 3, wins: 3, draws: 0, losses: 0 },
      { rating: 1600, points: 1.5, wins: 1, draws: 1, losses: 1 },
    ]);
    expect(points).toEqual([
      { rating: 1500, scoreRate: 2 / 3 },
      { rating: 1600, scoreRate: 0.5 },
    ]);
  });
});
