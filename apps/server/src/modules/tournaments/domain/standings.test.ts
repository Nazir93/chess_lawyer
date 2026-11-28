import { describe, expect, it } from "vitest";
import { computeStandings } from "./standings.js";

describe("computeStandings", () => {
  it("scores swiss with Buchholz cut-1 ordering", () => {
    // Worked example (independent of implementation):
    // Round 1: A beats B, C beats D
    // Round 2: A draws C, B beats D
    // Points: A 1.5, C 1.5, B 1, D 0
    // Opponents' scores: A→[B1,C1.5]=2.5; C→[D0,A1.5]=1.5
    // Buchholz cut-1 drops lowest opponent: A drops 1 → 1.5; C drops 0 → 1.5
    // Full Buchholz: A 2.5 > C 1.5 → A places above C
    const rows = computeStandings({
      system: "swiss",
      memberIds: ["A", "B", "C", "D"],
      games: [
        {
          roundNo: 1,
          whiteMemberId: "A",
          blackMemberId: "B",
          result: "white_win",
        },
        {
          roundNo: 1,
          whiteMemberId: "C",
          blackMemberId: "D",
          result: "white_win",
        },
        {
          roundNo: 2,
          whiteMemberId: "A",
          blackMemberId: "C",
          result: "draw",
        },
        {
          roundNo: 2,
          whiteMemberId: "B",
          blackMemberId: "D",
          result: "white_win",
        },
      ],
    });
    expect(rows.map((r) => r.memberId)).toEqual(["A", "C", "B", "D"]);
    expect(rows[0]).toMatchObject({
      memberId: "A",
      points: 1.5,
      wins: 1,
      draws: 1,
      losses: 0,
      place: 1,
    });
    expect(rows[1]).toMatchObject({ memberId: "C", points: 1.5, place: 2 });
    expect(rows[0]!.tiebreakScores[1]).toBeGreaterThan(rows[1]!.tiebreakScores[1]!);
  });

  it("uses Sonneborn-Berger for round robin", () => {
    const rows = computeStandings({
      system: "round_robin",
      memberIds: ["A", "B", "C"],
      games: [
        {
          roundNo: 1,
          whiteMemberId: "A",
          blackMemberId: "B",
          result: "white_win",
        },
        {
          roundNo: 1,
          whiteMemberId: "A",
          blackMemberId: "C",
          result: "draw",
        },
        {
          roundNo: 1,
          whiteMemberId: "B",
          blackMemberId: "C",
          result: "black_win",
        },
      ],
    });
    expect(rows[0]!.memberId).toBe("A");
    expect(rows[0]!.points).toBe(1.5);
    expect(rows[0]!.tiebreakScores[0]).toBeGreaterThan(0);
  });
});
