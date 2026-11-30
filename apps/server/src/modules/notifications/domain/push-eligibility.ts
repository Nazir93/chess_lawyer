/** TZ §8: which templates may use Web Push. */
const ALWAYS_PUSH_PREFIXES = ["application.", "membership.", "seat_offer."] as const;

const ALWAYS_PUSH_EXACT = new Set([
  "event.cancelled",
  "event.updated",
  "event.announce",
  "club.announcement",
  "broadcast.manual",
]);

const REMINDER_TEMPLATES = new Set(["event.reminder.24h", "event.reminder.2h"]);

export function isPushEligibleTemplate(template: string): boolean {
  if (ALWAYS_PUSH_EXACT.has(template)) return true;
  if (REMINDER_TEMPLATES.has(template)) return true;
  return ALWAYS_PUSH_PREFIXES.some((p) => template.startsWith(p));
}

export function shouldSendPush(input: {
  template: string;
  webPushPref: boolean;
  eventRemindersPref: boolean;
  hasSubscription: boolean;
}): boolean {
  if (!input.hasSubscription) return false;
  if (!isPushEligibleTemplate(input.template)) return false;
  if (REMINDER_TEMPLATES.has(input.template)) {
    return input.webPushPref && input.eventRemindersPref;
  }
  // System / matrix-required: only master webPush off blocks
  if (
    ALWAYS_PUSH_PREFIXES.some((p) => input.template.startsWith(p)) ||
    ALWAYS_PUSH_EXACT.has(input.template)
  ) {
    // TZ: system cannot be disabled — still send if subscribed
    return true;
  }
  return input.webPushPref;
}

/** Body for Web Push: no PDn (names, contacts). */
export function pushNotificationCopy(input: {
  template: string;
  eventTitle?: string | null;
}): { title: string; body: string } {
  const title = "Lawyer Chess Club";
  if (
    (input.template === "club.announcement" || input.template === "broadcast.manual") &&
    input.eventTitle?.trim()
  ) {
    return { title, body: input.eventTitle.trim() };
  }
  if (input.template.startsWith("event.") && input.eventTitle?.trim()) {
    return { title, body: input.eventTitle.trim() };
  }
  if (input.template.startsWith("seat_offer.")) {
    return { title, body: "Предложение места на мероприятие" };
  }
  if (input.template.startsWith("membership.")) {
    return { title, body: "Изменение статуса членства" };
  }
  if (input.template.startsWith("application.")) {
    return { title, body: "Обновление по заявке" };
  }
  return { title, body: "Новое уведомление клуба" };
}
