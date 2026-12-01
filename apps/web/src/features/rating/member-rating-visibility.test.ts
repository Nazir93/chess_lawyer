import { describe, expect, it } from "vitest";
import { showMemberRatingStats } from "./member-rating-visibility.js";

describe("showMemberRatingStats (spec 0047 AC-3)", () => {
  it("hides when both counts are zero", () => {
    expect(showMemberRatingStats({ ratedGamesCount: 0, tournamentsCount: 0 })).toBe(
      false,
    );
  });

  it("shows when either count is positive", () => {
    expect(showMemberRatingStats({ ratedGamesCount: 1, tournamentsCount: 0 })).toBe(
      true,
    );
    expect(showMemberRatingStats({ ratedGamesCount: 0, tournamentsCount: 2 })).toBe(
      true,
    );
  });
});
