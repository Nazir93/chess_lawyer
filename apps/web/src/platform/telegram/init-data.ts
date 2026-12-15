type TelegramWebApp = {
  initData?: string;
  ready?: () => void;
  expand?: () => void;
  isExpanded?: boolean;
  requestFullscreen?: () => void;
  isVersionAtLeast?: (version: string) => boolean;
  onEvent?: (event: string, handler: (...args: unknown[]) => void) => void;
  offEvent?: (event: string, handler: (...args: unknown[]) => void) => void;
};

type TelegramWindow = Window & {
  Telegram?: { WebApp?: TelegramWebApp };
};

function webApp(): TelegramWebApp | undefined {
  try {
    return (window as TelegramWindow).Telegram?.WebApp;
  } catch {
    return undefined;
  }
}

/** Pull the sheet to full height; ask for immersive fullscreen when the client supports it. */
function expandTelegramViewport(app: TelegramWebApp): void {
  try {
    app.expand?.();
  } catch {
    /* ignore */
  }
  try {
    if (
      typeof app.requestFullscreen === "function" &&
      (app.isVersionAtLeast?.("8.0") ?? true)
    ) {
      app.requestFullscreen();
    }
  } catch {
    /* older clients / unsupported platforms */
  }
}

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

/**
 * Tell Telegram the UI is ready and force full-height opening.
 * Menu Button, inline «Открыть» and deep links all share this path.
 */
export function notifyTelegramReady(): void {
  const app = webApp();
  if (!app) return;
  try {
    app.ready?.();
  } catch {
    /* ignore */
  }
  expandTelegramViewport(app);
  // If the user collapses the sheet, pull it open again once stable.
  const onViewport = (...args: unknown[]) => {
    const detail = args[0] as { isStateStable?: boolean } | undefined;
    if (detail && detail.isStateStable === false) return;
    if (app.isExpanded === false) expandTelegramViewport(app);
  };
  try {
    app.onEvent?.("viewportChanged", onViewport);
  } catch {
    /* ignore */
  }
}
