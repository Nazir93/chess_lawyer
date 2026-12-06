import { describe, expect, it } from "vitest";
import { regulationLine } from "./regulation.js";

describe("regulationLine", () => {
  it("formats tournament regulation", () => {
    expect(
      regulationLine("tournament", {
        system: "swiss",
        timeControl: "15+10",
        rounds: 5,
      }),
    ).toBe("швейцарка, 5 тур., 15+10");
  });

  it("formats club night", () => {
    expect(regulationLine("club_night", null)).toBe("клубный вечер");
  });
});
