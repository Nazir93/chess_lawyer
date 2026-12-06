import { describe, expect, it } from "vitest";
import { applyTournamentBatch, expectedScore, kFactor, rawDelta } from "./elo.js";

describe("LCC Elo Q04 approved examples", () => {
  it("1: equal 1200 white wins K=40 → +20/−20", () => {
    const out = applyTournamentBatch({
      players: [
        { memberId: "A", rating: 1200, ratedGamesCount: 0 },
        { memberId: "B", rating: 1200, ratedGamesCount: 0 },
      ],
      games: [{ whiteMemberId: "A", blackMemberId: "B", whiteScore: 1 }],
    });
    expect(out.find((r) => r.memberId === "A")).toMatchObject({
      delta: 20,
      newRating: 1220,
    });
    expect(out.find((r) => r.memberId === "B")).toMatchObject({
      delta: -20,
      newRating: 1180,
    });
  });

  it("2: 1400 vs 1200 draw K=20 → −5/+5", () => {
    expect(expectedScore(1400, 1200)).toBeCloseTo(0.7597, 3);
    const out = applyTournamentBatch({
      players: [
        { memberId: "H", rating: 1400, ratedGamesCount: 25 },
        { memberId: "L", rating: 1200, ratedGamesCount: 25 },
      ],
      games: [{ whiteMemberId: "H", blackMemberId: "L", whiteScore: 0.5 }],
    });
    expect(out.find((r) => r.memberId === "H")).toMatchObject({
      delta: -5,
      newRating: 1395,
    });
    expect(out.find((r) => r.memberId === "L")).toMatchObject({
      delta: 5,
      newRating: 1205,
    });
  });

  it("3: 1600 vs 1200 higher wins K=20 → +2/−2", () => {
    const out = applyTournamentBatch({
      players: [
        { memberId: "H", rating: 1600, ratedGamesCount: 30 },
        { memberId: "L", rating: 1200, ratedGamesCount: 30 },
      ],
      games: [{ whiteMemberId: "H", blackMemberId: "L", whiteScore: 1 }],
    });
    expect(out.find((r) => r.memberId === "H")).toMatchObject({
      delta: 2,
      newRating: 1602,
    });
    expect(out.find((r) => r.memberId === "L")).toMatchObject({
      delta: -2,
      newRating: 1198,
    });
  });

  it("4: batch A beats B, A draws C from start 1200", () => {
    const out = applyTournamentBatch({
      players: [
        { memberId: "A", rating: 1200, ratedGamesCount: 0 },
        { memberId: "B", rating: 1200, ratedGamesCount: 0 },
        { memberId: "C", rating: 1200, ratedGamesCount: 0 },
      ],
      games: [
        { whiteMemberId: "A", blackMemberId: "B", whiteScore: 1 },
        { whiteMemberId: "A", blackMemberId: "C", whiteScore: 0.5 },
      ],
    });
    expect(out.find((r) => r.memberId === "A")).toMatchObject({
      delta: 20,
      newRating: 1220,
      gamesPlayed: 2,
    });
    expect(out.find((r) => r.memberId === "B")).toMatchObject({
      delta: -20,
      newRating: 1180,
    });
    expect(out.find((r) => r.memberId === "C")).toMatchObject({
      delta: 0,
      newRating: 1200,
    });
  });

  it("5: asymmetric K A(5 games) beats B(25) at 1300 → +20/−10", () => {
    expect(kFactor(5)).toBe(40);
    expect(kFactor(25)).toBe(20);
    expect(
      rawDelta({
        rating: 1300,
        opponentRating: 1300,
        score: 1,
        ratedGamesCount: 5,
      }),
    ).toBe(20);
    const out = applyTournamentBatch({
      players: [
        { memberId: "A", rating: 1300, ratedGamesCount: 5 },
        { memberId: "B", rating: 1300, ratedGamesCount: 25 },
      ],
      games: [{ whiteMemberId: "A", blackMemberId: "B", whiteScore: 1 }],
    });
    expect(out.find((r) => r.memberId === "A")).toMatchObject({
      delta: 20,
      newRating: 1320,
    });
    expect(out.find((r) => r.memberId === "B")).toMatchObject({
      delta: -10,
      newRating: 1290,
    });
  });
});
