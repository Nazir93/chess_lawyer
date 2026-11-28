import { describe, expect, it } from "vitest";
import { businessRuleSeeds } from "../../../db/seed/business-rules.js";
import { parseBusinessRuleValue } from "./business-rules.schema.js";

describe("parseBusinessRuleValue", () => {
  it("accepts every seeded BR value", () => {
    for (const row of businessRuleSeeds) {
      expect(() => parseBusinessRuleValue(row.code, row.value)).not.toThrow();
    }
  });

  it("rejects a malformed BR01", () => {
    expect(() => parseBusinessRuleValue("BR01", { days: -1 })).toThrow();
  });

  it("rejects an unknown code", () => {
    expect(() => parseBusinessRuleValue("BR99", {})).toThrow(/Unknown/);
  });
});
