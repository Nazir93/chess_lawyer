import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export type TelegramLoginPayload = {
  id: number | string;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number | string;
  hash: string;
};

export type VerifyTelegramLoginSuccess = {
  ok: true;
  hash: string;
  authDate: number;
  user: {
    id: number;
    username?: string;
  };
};

export type VerifyTelegramLoginFailure = {
  ok: false;
  code: "login_invalid" | "login_stale";
};

export type VerifyTelegramLoginResult =
  VerifyTelegramLoginSuccess | VerifyTelegramLoginFailure;

export type VerifyTelegramLoginOptions = {
  botToken: string;
  maxAgeSeconds: number;
  futureSkewSeconds?: number;
  nowSeconds?: number;
};

/**
 * Telegram Login Widget verification.
 * Secret = SHA256(bot_token) raw bytes (not WebAppData HMAC).
 * Empty field values are omitted from the check string.
 */
export function verifyTelegramLogin(
  payload: TelegramLoginPayload,
  options: VerifyTelegramLoginOptions,
): VerifyTelegramLoginResult {
  const hash = String(payload.hash ?? "");
  if (!/^[0-9a-fA-F]{64}$/.test(hash)) {
    return { ok: false, code: "login_invalid" };
  }
  const normalizedHash = hash.toLowerCase();

  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (key === "hash") continue;
    if (value === undefined || value === null || value === "") continue;
    fields[key] = String(value);
  }

  const check = Object.keys(fields)
    .sort()
    .map((key) => `${key}=${fields[key]}`)
    .join("\n");

  const secret = createHash("sha256").update(options.botToken).digest();
  const expected = createHmac("sha256", secret).update(check).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(normalizedHash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, code: "login_invalid" };
  }

  const authDate = Number(payload.auth_date);
  if (!Number.isFinite(authDate) || authDate <= 0) {
    return { ok: false, code: "login_invalid" };
  }

  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const skew = options.futureSkewSeconds ?? 60;
  if (authDate > now + skew) {
    return { ok: false, code: "login_invalid" };
  }
  if (now - authDate > options.maxAgeSeconds) {
    return { ok: false, code: "login_stale" };
  }

  const id = Number(payload.id);
  if (!Number.isFinite(id)) {
    return { ok: false, code: "login_invalid" };
  }

  return {
    ok: true,
    hash: normalizedHash,
    authDate,
    user: {
      id,
      username:
        typeof payload.username === "string" && payload.username.length > 0
          ? payload.username
          : undefined,
    },
  };
}

/** Test helper: sign a Login Widget payload with a fake bot token. */
export function signTelegramLoginForTests(
  fields: Omit<TelegramLoginPayload, "hash">,
  botToken: string,
): TelegramLoginPayload {
  const pairs: Record<string, string> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null || value === "") continue;
    pairs[key] = String(value);
  }
  const check = Object.keys(pairs)
    .sort()
    .map((key) => `${key}=${pairs[key]}`)
    .join("\n");
  const secret = createHash("sha256").update(botToken).digest();
  const hash = createHmac("sha256", secret).update(check).digest("hex");
  return { ...fields, hash };
}
