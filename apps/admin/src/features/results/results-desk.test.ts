import { describe, expect, it } from "vitest";
import {
  filterRowsByRound,
  roundOptionsFrom,
  standingDisplayName,
} from "./results-desk.js";

describe("results-desk (spec 0074)", () => {
  it("builds sorted unique round tabs from planned + draft rows", () => {
    expect(roundOptionsFrom([{ roundNo: "3" }, { roundNo: "1" }], 2)).toEqual([
      "1",
      "2",
      "3",
    ]);
    expect(roundOptionsFrom([{ roundNo: "" }, { roundNo: "x" }], null)).toEqual([]);
    expect(roundOptionsFrom([], 0)).toEqual(["1"]);
  });

  it("filters draft rows by round without losing original indices", () => {
    const rows = [
      { roundNo: "1", boardNo: "a" },
      { roundNo: "2", boardNo: "b" },
      { roundNo: "1", boardNo: "c" },
    ];
    expect(filterRowsByRound(rows, "all")).toHaveLength(3);
    expect(filterRowsByRound(rows, "1")).toEqual([
      { row: rows[0], idx: 0 },
      { row: rows[2], idx: 2 },
    ]);
    expect(filterRowsByRound(rows, "9")).toEqual([]);
  });

  it("prefers standing displayName then participant lookup", () => {
    expect(
      standingDisplayName(
        {
          memberId: "m1",
          displayName: "Иванов",
          membershipNumber: "42",
        },
        [],
      ),
    ).toBe("42 · Иванов");
    expect(standingDisplayName({ memberId: "m2", displayName: "Петров" }, [])).toBe(
      "Петров",
    );
    expect(
      standingDisplayName({ memberId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" }, [
        {
          memberId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
          membershipNumber: "7",
          displayName: "Сидоров",
        },
      ]),
    ).toBe("7 · Сидоров");
    expect(
      standingDisplayName({ memberId: "abcdefgh-ijkl-mnop-qrst-uvwxyz012345" }, []),
    ).toBe("abcdefgh");
  });
});
