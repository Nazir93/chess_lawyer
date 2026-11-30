import { describe, expect, it } from "vitest";
import { inboxCopy, linkFromPayload } from "./inbox.js";

describe("inbox helpers", () => {
  it("builds event and application links", () => {
    expect(linkFromPayload("application.approved", {})).toEqual({
      kind: "application",
    });
    expect(linkFromPayload("event.reminder.24h", { eventId: "e1" })).toEqual({
      kind: "event",
      eventId: "e1",
    });
    expect(linkFromPayload("event.reminder.24h", {})).toBeNull();
  });

  it("builds announcement deep links", () => {
    // covers: AC-3
    expect(
      linkFromPayload("club.announcement", {
        announcementId: "a1",
      }),
    ).toEqual({ kind: "announcement", announcementId: "a1" });
    expect(
      linkFromPayload("broadcast.manual", {
        link: { kind: "announcement", announcementId: "a2" },
      }),
    ).toEqual({ kind: "announcement", announcementId: "a2" });
    expect(inboxCopy("club.announcement", { text: "Hi" }).title).toBe(
      "Объявление клуба",
    );
  });

  it("prefers payload text for body", () => {
    expect(inboxCopy("registration.created", { text: "Вы записаны: Вечер" })).toEqual({
      title: "Запись подтверждена",
      body: "Вы записаны: Вечер",
    });
  });
});
