export type BroadcastReason =
  "club_notice" | "event_reminder_extra" | "safety" | "other";

/** Spec 0029 channel matrix for club announcement + manual broadcast. */
export function shouldSendClubBot(_prefs: {
  eventReminders: boolean;
  webPush: boolean;
}): boolean {
  return true;
}

export function shouldSendClubPush(prefs: {
  eventReminders: boolean;
  webPush: boolean;
}): boolean {
  return prefs.webPush;
}

export function shouldSendBroadcastBot(
  reason: BroadcastReason,
  prefs: { eventReminders: boolean; webPush: boolean },
): boolean {
  if (reason === "event_reminder_extra") return prefs.eventReminders;
  return true;
}

export function shouldSendBroadcastPush(
  reason: BroadcastReason,
  prefs: { eventReminders: boolean; webPush: boolean },
): boolean {
  if (reason === "safety") return true;
  if (reason === "event_reminder_extra") {
    return prefs.eventReminders && prefs.webPush;
  }
  return prefs.webPush;
}

export function truncateBotText(text: string, maxChars = 3800): string {
  const chars = [...text];
  if (chars.length <= maxChars) return text;
  return `${chars.slice(0, maxChars).join("")}…`;
}
