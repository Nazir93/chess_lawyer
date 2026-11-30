import { describe, expect, it } from "vitest";
import {
  formatRatingDelta,
  gameScoreLabel,
  ratingDeltaTone,
  winRatePct,
} from "./format.js";

describe("ratingDeltaTone", () => {
  it("maps sign to tone", () => {
    expect(ratingDeltaTone(3)).toBe("positive");
    expect(ratingDeltaTone(-1)).toBe("negative");
    expect(ratingDeltaTone(0)).toBe("zero");
    expect(ratingDeltaTone(null)).toBeUndefined();
  });
});

describe("gameScoreLabel", () => {
  it("maps color and result to chess score", () => {
    expect(gameScoreLabel("white", "win")).toBe("1–0");
    expect(gameScoreLabel("white", "loss")).toBe("0–1");
    expect(gameScoreLabel("black", "win")).toBe("0–1");
    expect(gameScoreLabel("black", "loss")).toBe("1–0");
    expect(gameScoreLabel("white", "draw")).toBe("½–½");
    expect(gameScoreLabel("black", "draw")).toBe("½–½");
  });
});

describe("winRatePct", () => {
  it("returns 0 when there are no games", () => {
    expect(winRatePct(0, 0, 0)).toBe(0);
  });

  it("rounds the win share of the total", () => {
    expect(winRatePct(1, 0, 0)).toBe(100);
    expect(winRatePct(1, 1, 0)).toBe(50);
    expect(winRatePct(31, 1, 2)).toBe(91);
  });
});

describe("formatRatingDelta", () => {
  it("shows em dash when delta is null", () => {
    expect(formatRatingDelta(null)).toBe("—");
    expect(formatRatingDelta(undefined)).toBe("—");
  });

  it("keeps signed numbers via formatDelta", () => {
    expect(formatRatingDelta(20)).toMatch(/\+ ?20/);
    expect(formatRatingDelta(-20)).toMatch(/[−-] ?20/);
    expect(formatRatingDelta(0)).toBe("0");
  });
});
