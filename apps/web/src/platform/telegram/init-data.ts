type TelegramWebApp = {
  initData?: string;
  ready?: () => void;
};

type TelegramWindow = Window & {
  Telegram?: { WebApp?: TelegramWebApp };
};

function currentHash(): string {
  try {
    return typeof window !== "undefined" ? (window.location?.hash ?? "") : "";
  } catch {
    return "";
  }
}

/**
 * Drop Telegram shell keys (`tgWebApp*`). Keep every other field, including
 * future signed keys, so HMAC on the server still matches.
 */
export function sanitizeInitData(raw: string): string {
  if (!raw) return "";
  const params = new URLSearchParams(raw);
  const out = new URLSearchParams();
  for (const key of [...params.keys()].sort()) {
    if (key.startsWith("tgWebApp")) continue;
    const value = params.get(key);
    if (value == null) continue;
    out.set(key, value);
  }
  if (!out.get("user") || !out.get("hash")) return "";
  return out.toString();
}

/** Telegram puts the signed payload in the location hash when opening a Mini App. */
export function initDataFromLocationHash(hash = currentHash()): string {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return "";
  const params = new URLSearchParams(raw);
  const fromKey = params.get("tgWebAppData");
  if (fromKey && fromKey.trim().length > 0) {
    return sanitizeInitData(fromKey);
  }
  // Some clients pass the query string itself as the hash body.
  if (raw.includes("user=") && raw.includes("hash=")) {
    return sanitizeInitData(raw);
  }
  return "";
}

/** Signed initData string only. Never use initDataUnsafe for auth. */
export function getInitData(): string {
  try {
    const webApp = (window as TelegramWindow).Telegram?.WebApp;
    const fromSdk = webApp?.initData ?? "";
    if (fromSdk.length > 0) return fromSdk;
  } catch {
    /* no window */
  }
  return initDataFromLocationHash();
}

/**
 * start_param for client routing only (deep links).
 * Parsed from the signed initData string, not from initDataUnsafe.
 */
export function getStartParamForRouting(): string | null {
  const initData = getInitData();
  if (!initData) return null;
  const value = new URLSearchParams(initData).get("start_param");
  return value && value.trim().length > 0 ? value.trim() : null;
}

export function notifyTelegramReady(): void {
  (window as TelegramWindow).Telegram?.WebApp?.ready?.();
}
