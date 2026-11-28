import { describe, expect, it } from "vitest";
import {
  isInReminderWindow,
  shouldSendBot,
  templateForEventTopic,
} from "./event-notify.js";

describe("event notify domain", () => {
  it("gates optional reminder bot by prefs", () => {
    expect(
      shouldSendBot({
        template: "event.reminder.24h",
        eventRemindersPref: false,
      }),
    ).toBe(false);
    expect(
      shouldSendBot({
        template: "seat_offer.created",
        eventRemindersPref: false,
      }),
    ).toBe(true);
  });

  it("maps reminder templates", () => {
    expect(templateForEventTopic("event.reminder", 24)).toBe("event.reminder.24h");
    expect(templateForEventTopic("event.reminder", 2)).toBe("event.reminder.2h");
  });

  it("detects reminder window with skew", () => {
    const startAt = new Date("2030-01-02T18:00:00.000Z");
    const now = new Date("2030-01-01T18:00:00.000Z"); // 24h before
    expect(
      isInReminderWindow({
        startAt,
        now,
        hoursBefore: 24,
        skewMinutes: 5,
      }),
    ).toBe(true);
    expect(
      isInReminderWindow({
        startAt,
        now: new Date("2030-01-01T17:00:00.000Z"),
        hoursBefore: 24,
        skewMinutes: 5,
      }),
    ).toBe(false);
  });
});
