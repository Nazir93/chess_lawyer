import { createHmac, timingSafeEqual } from "node:crypto";

const TTL_MS = 10 * 60 * 1000;

function canonicalPositiveInt(raw: string): number | null {
  if (!/^[1-9][0-9]*$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n <= 0) return null;
  if (String(n) !== raw) return null;
  return n;
}

/** Staging-friendly signed handoff: telegramId.exp.hmac (bot-token keyed). */
export function issueBotHandoff(
  telegramId: number,
  botToken: string,
  nowMs = Date.now(),
): string {
  if (!Number.isSafeInteger(telegramId) || telegramId <= 0) {
    throw new Error("telegramId must be a positive safe integer");
  }
  const exp = nowMs + TTL_MS;
  const body = `${telegramId}.${exp}`;
  const mac = createHmac("sha256", botToken).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function verifyBotHandoff(
  token: string,
  botToken: string,
  nowMs = Date.now(),
):
  | { ok: true; telegramId: number }
  | { ok: false; code: "handoff_invalid" | "handoff_stale" } {
  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, code: "handoff_invalid" };
  const [idRaw, expRaw, mac] = parts;
  if (!idRaw || !expRaw || !mac) return { ok: false, code: "handoff_invalid" };

  const telegramId = canonicalPositiveInt(idRaw);
  const exp = canonicalPositiveInt(expRaw);
  if (telegramId === null || exp === null) {
    return { ok: false, code: "handoff_invalid" };
  }

  // MAC over the exact wire body so non-canonical forms cannot remint the key.
  const body = `${idRaw}.${expRaw}`;
  const expected = createHmac("sha256", botToken).update(body).digest("base64url");
  const a = Buffer.from(expected);
  const b = Buffer.from(mac);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, code: "handoff_invalid" };
  }
  if (nowMs > exp) return { ok: false, code: "handoff_stale" };
  return { ok: true, telegramId };
}
