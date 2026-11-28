import { describe, expect, it } from "vitest";
import { businessRuleInsertRows, businessRuleSeeds } from "./business-rules.js";

describe("businessRuleSeeds", () => {
  it("covers BR01 through BR18", () => {
    const codes = businessRuleSeeds.map((row) => row.code);
    expect(codes).toEqual([
      "BR01",
      "BR02",
      "BR03",
      "BR04",
      "BR05",
      "BR06",
      "BR07",
      "BR08",
      "BR09",
      "BR10",
      "BR11",
      "BR12",
      "BR13",
      "BR14",
      "BR15",
      "BR16",
      "BR17",
      "BR18",
    ]);
  });

  it("starts LCC rating at 1200", () => {
    const br12 = businessRuleSeeds.find((row) => row.code === "BR12");
    expect(br12?.value).toEqual({ engine: "lcc_elo", startRating: 1200 });
  });

  it("builds insert rows with ids", () => {
    const rows = businessRuleInsertRows();
    expect(rows).toHaveLength(18);
    expect(rows[0]?.id).toMatch(/-/);
  });
});
