import { describe, expect, it } from "vitest";
import { parseResultsCsv } from "./csv-import.js";

describe("parseResultsCsv", () => {
  it("parses header and result aliases", () => {
    const csv = [
      "round,board,white_membership_number,black_membership_number,result",
      "1,1,LCC-0001,LCC-0002,1-0",
      "1,2,LCC-0003,-,bye",
    ].join("\n");
    const parsed = parseResultsCsv(csv);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toEqual([
      {
        roundNo: 1,
        boardNo: 1,
        whiteNumber: "LCC-0001",
        blackNumber: "LCC-0002",
        result: "white_win",
      },
      {
        roundNo: 1,
        boardNo: 2,
        whiteNumber: "LCC-0003",
        blackNumber: null,
        result: "bye",
      },
    ]);
  });
});
