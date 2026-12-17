import { describe, expect, it } from "vitest";
import { mergeActorLabels } from "./merge-actor-labels.js";

describe("mergeActorLabels (0079 AC-1)", () => {
  it("prefers display name, then membership number, skips empty", () => {
    const labels = mergeActorLabels(
      ["a", "b", "c", "d"],
      new Map([
        ["a", "Анна"],
        ["b", "  "],
        ["c", null],
      ]),
      new Map([
        ["b", "LCC-0002"],
        ["c", "LCC-0003"],
        ["d", "LCC-0004"],
      ]),
    );
    expect(labels.get("a")).toBe("Анна");
    expect(labels.get("b")).toBe("LCC-0002");
    expect(labels.get("c")).toBe("LCC-0003");
    expect(labels.get("d")).toBe("LCC-0004");
  });

  it("omits actors with neither name nor number", () => {
    const labels = mergeActorLabels(["x"], new Map(), new Map());
    expect(labels.has("x")).toBe(false);
  });
});
