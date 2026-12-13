import { createHmac, timingSafeEqual } from "node:crypto";

export type VerifyInitDataSuccess = {
  ok: true;
  hash: string;
  authDate: number;
  user: {
    id: number;
    username?: string;
  };
  startParam?: string;
};

export type VerifyInitDataFailure = {
  ok: false;
  code: "initdata_invalid" | "initdata_stale";
};

export type VerifyInitDataResult = VerifyInitDataSuccess | VerifyInitDataFailure;

export type VerifyInitDataOptions = {
  botToken: string;
  /** BR04 window in seconds. */
  maxAgeSeconds: number;
  /** Allowed future skew for auth_date (seconds). Default 60. */
  futureSkewSeconds?: number;
  nowSeconds?: number;
};

/**
 * Telegram Mini App initData HMAC verification (bot-token algorithm).
 * Replay is handled by the caller using the returned lowercase `hash`.
 */
export function verifyInitData(
  initData: string,
  options: VerifyInitDataOptions,
): VerifyInitDataResult {
  if (!initData || initData.length > 4096) {
    return { ok: false, code: "initdata_invalid" };
  }

  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash || !/^[0-9a-fA-F]{64}$/.test(hash)) {
    return { ok: false, code: "initdata_invalid" };
  }
  const normalizedHash = hash.toLowerCase();

  // Bot-token HMAC: exclude ONLY `hash`. Keep `signature` in the check string —
  // real Telegram clients (Bot API 7+) include it; dropping it yields
  // initdata_invalid on every login while self-signed fixtures still pass.
  params.delete("hash");

  const check = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  const secret = createHmac("sha256", "WebAppData").update(options.botToken).digest();
  const expected = createHmac("sha256", secret).update(check).digest("hex");

  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(normalizedHash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, code: "initdata_invalid" };
  }

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate) || authDate <= 0) {
    return { ok: false, code: "initdata_invalid" };
  }

  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const skew = options.futureSkewSeconds ?? 60;
  if (authDate > now + skew) {
    return { ok: false, code: "initdata_invalid" };
  }
  if (now - authDate > options.maxAgeSeconds) {
    return { ok: false, code: "initdata_stale" };
  }

  const userRaw = params.get("user");
  if (!userRaw) {
    return { ok: false, code: "initdata_invalid" };
  }

  let userJson: { id?: unknown; username?: unknown };
  try {
    userJson = JSON.parse(userRaw) as { id?: unknown; username?: unknown };
  } catch {
    return { ok: false, code: "initdata_invalid" };
  }

  if (typeof userJson.id !== "number" || !Number.isFinite(userJson.id)) {
    return { ok: false, code: "initdata_invalid" };
  }

  const startParam = params.get("start_param") ?? undefined;

  return {
    ok: true,
    hash: normalizedHash,
    authDate,
    user: {
      id: userJson.id,
      username: typeof userJson.username === "string" ? userJson.username : undefined,
    },
    startParam,
  };
}

/** Test helper: build a signed initData string for a fake bot token. */
export function signInitDataForTests(
  fields: Record<string, string>,
  botToken: string,
): string {
  const params = new URLSearchParams(fields);
  params.delete("hash");
  // Mirror production HMAC: `signature` stays in the check string when present.
  const check = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secret).update(check).digest("hex");
  params.set("hash", hash);
  return params.toString();
}
