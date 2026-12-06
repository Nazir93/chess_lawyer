import { describe, expect, it } from "vitest";
import { computeEveningStats } from "./evening-stats.js";

describe("computeEveningStats", () => {
  it("matches spec example: 1-0 and draw → white 1.5 black 0.5", () => {
    expect(
      computeEveningStats({
        played: 3,
        firstTimers: 1,
        games: [{ result: "white_win" }, { result: "draw" }],
      }),
    ).toEqual({
      played: 3,
      firstTimers: 1,
      games: 2,
      whitePoints: 1.5,
      blackPoints: 0.5,
    });
  });

  it("ignores bye in game and colour totals", () => {
    const stats = computeEveningStats({
      played: 4,
      firstTimers: 2,
      games: [
        { result: "white_win" },
        { result: "draw" },
        { result: "bye" },
        { result: "black_win" },
      ],
    });
    expect(stats.games).toBe(3);
    expect(stats.whitePoints).toBe(1.5);
    expect(stats.blackPoints).toBe(1.5);
  });

  it("treats forfeits as color results", () => {
    const stats = computeEveningStats({
      played: 2,
      firstTimers: 0,
      games: [{ result: "forfeit_white" }, { result: "forfeit_black" }],
    });
    expect(stats.games).toBe(2);
    expect(stats.whitePoints).toBe(1);
    expect(stats.blackPoints).toBe(1);
  });

  it("caps firstTimers at played", () => {
    expect(
      computeEveningStats({
        played: 3,
        firstTimers: 9,
        games: [],
      }).firstTimers,
    ).toBe(3);
  });
});
