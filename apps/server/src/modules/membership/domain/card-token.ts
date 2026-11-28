import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export type CardTokenPayload = {
  jti: string;
  mid: string;
  exp: number;
};

export type CardTokenOk = { ok: true; payload: CardTokenPayload };
export type CardTokenErr = {
  ok: false;
  code: "token_invalid" | "token_expired";
};

const PREFIX = "lcc1";

function b64urlEncode(buf: Buffer | string): string {
  const b = typeof buf === "string" ? Buffer.from(buf, "utf8") : buf;
  return b
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function b64urlDecode(s: string): Buffer {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + pad;
  return Buffer.from(b64, "base64");
}

function sign(body: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(body).digest();
}

export function issueCardToken(input: {
  membershipId: string;
  ttlSeconds: number;
  secret: string;
  nowMs?: number;
}): { token: string; payload: CardTokenPayload; expiresAt: Date } {
  const now = input.nowMs ?? Date.now();
  const payload: CardTokenPayload = {
    jti: randomUUID(),
    mid: input.membershipId,
    exp: Math.floor(now / 1000) + input.ttlSeconds,
  };
  const body = b64urlEncode(JSON.stringify(payload));
  const sig = b64urlEncode(sign(body, input.secret));
  return {
    token: `${PREFIX}.${body}.${sig}`,
    payload,
    expiresAt: new Date(payload.exp * 1000),
  };
}

export function verifyCardToken(
  token: string,
  secret: string,
  nowMs: number = Date.now(),
): CardTokenOk | CardTokenErr {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== PREFIX) {
    return { ok: false, code: "token_invalid" };
  }
  const body = parts[1]!;
  const sigPart = parts[2]!;
  let sig: Buffer;
  try {
    sig = b64urlDecode(sigPart);
  } catch {
    return { ok: false, code: "token_invalid" };
  }
  const expected = sign(body, secret);
  if (sig.length !== expected.length || !timingSafeEqual(sig, expected)) {
    return { ok: false, code: "token_invalid" };
  }
  let payload: CardTokenPayload;
  try {
    payload = JSON.parse(b64urlDecode(body).toString("utf8")) as CardTokenPayload;
  } catch {
    return { ok: false, code: "token_invalid" };
  }
  if (
    typeof payload.jti !== "string" ||
    typeof payload.mid !== "string" ||
    typeof payload.exp !== "number"
  ) {
    return { ok: false, code: "token_invalid" };
  }
  if (payload.exp * 1000 <= nowMs) {
    return { ok: false, code: "token_expired" };
  }
  return { ok: true, payload };
}
