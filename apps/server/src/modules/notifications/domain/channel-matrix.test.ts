import { describe, expect, it } from "vitest";
import {
  shouldSendBroadcastBot,
  shouldSendBroadcastPush,
  shouldSendClubPush,
  truncateBotText,
} from "./channel-matrix.js";

describe("channel matrix", () => {
  const on = { eventReminders: true, webPush: true };
  const off = { eventReminders: false, webPush: false };

  it("club push respects webPush", () => {
    expect(shouldSendClubPush(on)).toBe(true);
    expect(shouldSendClubPush(off)).toBe(false);
  });

  it("event_reminder_extra respects eventReminders", () => {
    expect(shouldSendBroadcastBot("event_reminder_extra", on)).toBe(true);
    expect(shouldSendBroadcastBot("event_reminder_extra", off)).toBe(false);
    expect(shouldSendBroadcastBot("safety", off)).toBe(true);
  });

  it("safety push ignores webPush opt-out", () => {
    expect(shouldSendBroadcastPush("safety", off)).toBe(true);
    expect(shouldSendBroadcastPush("club_notice", off)).toBe(false);
  });

  it("truncates bot text", () => {
    expect(truncateBotText("x".repeat(10), 5).endsWith("…")).toBe(true);
  });
});
