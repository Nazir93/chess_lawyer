import { describe, expect, it } from "vitest";
import { EventListItemSchema, EventResultsTopRowSchema } from "./index.js";

/** covers: AC-1 — resultsTop on EventListItem (spec 0050) */
describe("EventListItem resultsTop (0050)", () => {
  const base = {
    id: "01900000-0000-7000-8000-000000000001",
    type: "tournament" as const,
    title: "Past",
    status: "completed" as const,
    startAt: "2020-01-01T18:00:00.000Z",
    cutoffAt: "2020-01-01T12:00:00.000Z",
    capacity: 16,
    registeredCount: 8,
    freePlayAfter: false,
    venueName: "Hall",
    regulation: "swiss · 15+10 · 5",
    cancelReason: null,
    coverFileId: null,
    participantsPreview: [],
    hostName: null,
    myRegistration: null,
  };

  it("accepts empty resultsTop", () => {
    const parsed = EventListItemSchema.parse({ ...base, resultsTop: [] });
    expect(parsed.resultsTop).toEqual([]);
  });

  it("accepts up to three podium rows", () => {
    const rows = [
      { place: 1, displayName: "Анна", points: 4.5 },
      { place: 2, displayName: "Скрытый участник", points: 3 },
      { place: 3, displayName: "LCC-0003", points: 2 },
    ];
    for (const row of rows) {
      expect(EventResultsTopRowSchema.parse(row)).toEqual(row);
    }
    const parsed = EventListItemSchema.parse({ ...base, resultsTop: rows });
    expect(parsed.resultsTop).toHaveLength(3);
  });

  it("rejects more than three podium rows", () => {
    const tooMany = [
      { place: 1, displayName: "a", points: 1 },
      { place: 2, displayName: "b", points: 1 },
      { place: 3, displayName: "c", points: 1 },
      { place: 4, displayName: "d", points: 1 },
    ];
    expect(() => EventListItemSchema.parse({ ...base, resultsTop: tooMany })).toThrow();
  });
});
