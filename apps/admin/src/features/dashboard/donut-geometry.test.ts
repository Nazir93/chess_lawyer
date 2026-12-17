import { describe, expect, it } from "vitest";
import { buildDonutArcs, formatSharePercent } from "./donut-geometry.js";

describe("buildDonutArcs", () => {
  it("skips zero segments and keeps shares", () => {
    const arcs = buildDonutArcs(
      [
        { key: "a", value: 2 },
        { key: "b", value: 0 },
        { key: "c", value: 2 },
      ],
      100,
      10,
    );
    expect(arcs).toHaveLength(2);
    expect(arcs[0]?.key).toBe("a");
    expect(arcs[0]?.share).toBe(0.5);
    expect(arcs[0]?.dash).toBe(40);
    expect(arcs[1]?.key).toBe("c");
  });

  it("returns empty when total is zero", () => {
    expect(buildDonutArcs([{ key: "a", value: 0 }], 100, 8)).toEqual([]);
  });
});

describe("formatSharePercent", () => {
  it("formats edge shares", () => {
    expect(formatSharePercent(0)).toBe("0%");
    expect(formatSharePercent(0.004)).toBe("<1%");
    expect(formatSharePercent(0.42)).toBe("42%");
  });
});
