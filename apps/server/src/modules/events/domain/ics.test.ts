import { describe, expect, it } from "vitest";
import { buildEventIcs, toIcsUtc } from "./ics.js";

describe("buildEventIcs", () => {
  it("includes SUMMARY and DTSTART", () => {
    const start = new Date("2030-01-02T15:00:00.000Z");
    const ics = buildEventIcs({
      id: "11111111-1111-1111-1111-111111111111",
      title: "Вечер, зал",
      description: "Описание",
      startAt: start,
      status: "published",
      location: "Москва",
    });
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("SUMMARY:Вечер\\, зал");
    expect(ics).toContain(`DTSTART:${toIcsUtc(start)}`);
    expect(ics).toContain("STATUS:CONFIRMED");
  });

  it("marks cancelled events", () => {
    const ics = buildEventIcs({
      id: "11111111-1111-1111-1111-111111111111",
      title: "X",
      description: null,
      startAt: new Date("2030-01-02T15:00:00.000Z"),
      status: "cancelled",
      location: null,
    });
    expect(ics).toContain("STATUS:CANCELLED");
  });
});
