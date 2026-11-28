import { describe, expect, it } from "vitest";
import { isRatedGame, validateGamesDraft } from "./result-validation.js";

describe("validateGamesDraft", () => {
  const members = new Set(["m1", "m2", "m3"]);

  it("rejects unregistered players and self play", () => {
    const issues = validateGamesDraft({
      system: "swiss",
      rounds: 3,
      allowedMemberIds: members,
      freePlayAfter: false,
      games: [
        {
          roundNo: 1,
          whiteMemberId: "m1",
          blackMemberId: "m9",
          result: "white_win",
        },
        {
          roundNo: 1,
          whiteMemberId: "m2",
          blackMemberId: "m2",
          result: "draw",
        },
      ],
    });
    expect(issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(["player_not_registered", "same_player"]),
    );
  });

  it("rejects round outside range and duplicate pairing", () => {
    const issues = validateGamesDraft({
      system: "swiss",
      rounds: 2,
      allowedMemberIds: members,
      freePlayAfter: false,
      games: [
        {
          roundNo: 3,
          whiteMemberId: "m1",
          blackMemberId: "m2",
          result: "white_win",
        },
        {
          roundNo: 1,
          whiteMemberId: "m1",
          blackMemberId: "m2",
          result: "draw",
        },
        {
          roundNo: 1,
          whiteMemberId: "m2",
          blackMemberId: "m1",
          result: "black_win",
        },
      ],
    });
    expect(issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(["round_out_of_range", "duplicate_pairing"]),
    );
  });

  it("allows bye with white only", () => {
    const ok = validateGamesDraft({
      system: "swiss",
      rounds: 1,
      allowedMemberIds: members,
      freePlayAfter: false,
      games: [
        {
          roundNo: 1,
          whiteMemberId: "m1",
          blackMemberId: null,
          result: "bye",
        },
      ],
    });
    expect(ok).toEqual([]);
  });
});

describe("isRatedGame", () => {
  it("excludes forfeits and byes from rating", () => {
    expect(
      isRatedGame({
        ratingPolicy: "rated",
        system: "swiss",
        roundNo: 1,
        freePlayAfter: false,
        result: "forfeit_white",
      }),
    ).toBe(false);
  });

  it("rates free play only when allowed on rated tournament", () => {
    expect(
      isRatedGame({
        ratingPolicy: "rated",
        system: "swiss",
        roundNo: null,
        freePlayAfter: true,
        result: "draw",
      }),
    ).toBe(true);
    expect(
      isRatedGame({
        ratingPolicy: "rated",
        system: "swiss",
        roundNo: null,
        freePlayAfter: false,
        result: "draw",
      }),
    ).toBe(false);
  });
});
