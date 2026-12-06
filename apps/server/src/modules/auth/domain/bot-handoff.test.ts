import { describe, expect, it } from "vitest";
import { issueBotHandoff, verifyBotHandoff } from "./bot-handoff.js";

const BOT = "123456:ABC-test-token";

describe("bot handoff", () => {
  it("round-trips a fresh token", () => {
    const now = 1_700_000_000_000;
    const token = issueBotHandoff(42, BOT, now);
    expect(verifyBotHandoff(token, BOT, now + 1000)).toEqual({
      ok: true,
      telegramId: 42,
    });
  });

  it("rejects tampering and expiry", () => {
    const now = 1_700_000_000_000;
    const token = issueBotHandoff(42, BOT, now);
    expect(verifyBotHandoff(token + "x", BOT, now).ok).toBe(false);
    expect(verifyBotHandoff(token, BOT, now + 11 * 60 * 1000)).toEqual({
      ok: false,
      code: "handoff_stale",
    });
  });

  it("rejects non-canonical telegramId forms that would bypass replay", () => {
    const now = 1_700_000_000_000;
    const token = issueBotHandoff(42, BOT, now);
    const [id, exp, mac] = token.split(".");
    expect(id).toBe("42");
    expect(verifyBotHandoff(`042.${exp}.${mac}`, BOT, now).ok).toBe(false);
    expect(verifyBotHandoff(`+42.${exp}.${mac}`, BOT, now).ok).toBe(false);
    expect(verifyBotHandoff(`42e0.${exp}.${mac}`, BOT, now).ok).toBe(false);
  });
});
