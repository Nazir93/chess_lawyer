import { describe, expect, it } from "vitest";
import {
  isPushEligibleTemplate,
  pushNotificationCopy,
  shouldSendPush,
} from "./push-eligibility.js";

describe("push eligibility", () => {
  it("matches TZ matrix templates", () => {
    expect(isPushEligibleTemplate("membership.suspended")).toBe(true);
    expect(isPushEligibleTemplate("seat_offer.created")).toBe(true);
    expect(isPushEligibleTemplate("event.cancelled")).toBe(true);
    expect(isPushEligibleTemplate("event.reminder.24h")).toBe(true);
    expect(isPushEligibleTemplate("application.approved")).toBe(true);
    expect(isPushEligibleTemplate("registration.created")).toBe(false);
  });

  it("requires subscription and prefs for reminders", () => {
    expect(
      shouldSendPush({
        template: "event.reminder.24h",
        webPushPref: true,
        eventRemindersPref: false,
        hasSubscription: true,
      }),
    ).toBe(false);
    expect(
      shouldSendPush({
        template: "event.reminder.2h",
        webPushPref: true,
        eventRemindersPref: true,
        hasSubscription: true,
      }),
    ).toBe(true);
    expect(
      shouldSendPush({
        template: "event.reminder.24h",
        webPushPref: true,
        eventRemindersPref: true,
        hasSubscription: false,
      }),
    ).toBe(false);
  });

  it("sends system templates even when webPush pref is off", () => {
    expect(
      shouldSendPush({
        template: "membership.suspended",
        webPushPref: false,
        eventRemindersPref: false,
        hasSubscription: true,
      }),
    ).toBe(true);
    expect(
      shouldSendPush({
        template: "application.needs_info",
        webPushPref: false,
        eventRemindersPref: true,
        hasSubscription: true,
      }),
    ).toBe(true);
    expect(
      shouldSendPush({
        template: "event.cancelled",
        webPushPref: false,
        eventRemindersPref: false,
        hasSubscription: true,
      }),
    ).toBe(true);
  });

  it("avoids PDn in copy", () => {
    const copy = pushNotificationCopy({
      template: "membership.suspended",
      eventTitle: "Secret",
    });
    expect(copy.body).not.toMatch(/@|телефон|Telegram/i);
    expect(copy.body).toBe("Изменение статуса членства");
    expect(
      pushNotificationCopy({ template: "event.cancelled", eventTitle: "Blitz" }).body,
    ).toBe("Blitz");
    expect(pushNotificationCopy({ template: "registration.created" }).body).toBe(
      "Новое уведомление клуба",
    );
  });

  it("allows club announcement and broadcast push with title body", () => {
    // covers: AC-3, AC-5
    expect(isPushEligibleTemplate("club.announcement")).toBe(true);
    expect(isPushEligibleTemplate("broadcast.manual")).toBe(true);
    expect(
      pushNotificationCopy({
        template: "club.announcement",
        eventTitle: "Club news",
      }).body,
    ).toBe("Club news");
    expect(
      shouldSendPush({
        template: "club.announcement",
        webPushPref: false,
        eventRemindersPref: false,
        hasSubscription: true,
      }),
    ).toBe(true);
  });
});
