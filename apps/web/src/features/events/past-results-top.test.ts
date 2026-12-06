import { describe, expect, it } from "vitest";
import { toCardResultsTop } from "./past-results-top.js";

/** covers: AC-4 — list resultsTop → card podium props (spec 0050) */
describe("toCardResultsTop", () => {
  it("maps points to labels and caps at three", () => {
    const mapped = toCardResultsTop([
      { place: 1, displayName: "А", points: 4.5 },
      { place: 2, displayName: "Б", points: 3 },
      { place: 3, displayName: "В", points: 2 },
      { place: 4, displayName: "Г", points: 1 },
    ]);
    expect(mapped).toEqual([
      { place: 1, displayName: "А", pointsLabel: "4.5" },
      { place: 2, displayName: "Б", pointsLabel: "3" },
      { place: 3, displayName: "В", pointsLabel: "2" },
    ]);
  });

  it("treats missing as empty", () => {
    expect(toCardResultsTop(undefined)).toEqual([]);
    expect(toCardResultsTop([])).toEqual([]);
  });
});
