import { describe, expect, it } from "vitest";
import { formatRatingDelta, gameScoreLabel, ratingDeltaTone } from "./format.js";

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
