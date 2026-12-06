import { getInitData, initDataFromLocationHash } from "./init-data.js";

export type TelegramColorScheme = "light" | "dark" | undefined;

type TelegramWebApp = {
  colorScheme?: TelegramColorScheme;
  initData?: string;
  platform?: string;
  onEvent?: (event: string, handler: () => void) => void;
  offEvent?: (event: string, handler: () => void) => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
};

function webApp(): TelegramWebApp | undefined {
  return (window as unknown as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram
    ?.WebApp;
}

function platformFromHash(): string | null {
  let hash = "";
  try {
    hash = typeof window !== "undefined" ? (window.location?.hash ?? "") : "";
  } catch {
    hash = "";
  }
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return null;
  const value = new URLSearchParams(raw).get("tgWebAppPlatform");
  return value && value.trim().length > 0 ? value.trim() : null;
}

function hasTelegramWebViewBridge(): boolean {
  const w = window as unknown as {
    TelegramWebviewProxy?: unknown;
    TelegramWebview?: unknown;
  };
  return Boolean(w.TelegramWebviewProxy || w.TelegramWebview);
}

/** Prefer initData / known platform; bare WebApp object alone is not enough (SDK may exist outside TG). */
export function isTelegramMiniApp(): boolean {
  if (getInitData().length > 0) return true;
  if (initDataFromLocationHash().length > 0) return true;
  const app = webApp();
  if (app?.initData && app.initData.length > 0) return true;
  if (app?.platform && app.platform !== "unknown") return true;
  const hashPlatform = platformFromHash();
  if (hashPlatform && hashPlatform !== "unknown") return true;
  // Native bridge without initData yet (SDK still hydrating).
  return hasTelegramWebViewBridge();
}

/** Poll until signed initData appears (Telegram sometimes injects it after first paint). */
export async function waitForInitData(timeoutMs = 2500, stepMs = 100): Promise<string> {
  const started = Date.now();
  for (;;) {
    const data = getInitData();
    if (data.length > 0) return data;
    if (Date.now() - started >= timeoutMs) return "";
    await new Promise((r) => setTimeout(r, stepMs));
  }
}

/** Reads Telegram Mini App colorScheme; missing → light (spec 0003). */
export function readTelegramColorScheme(
  getScheme: () => TelegramColorScheme = () => webApp()?.colorScheme,
): "light" | "dark" {
  return getScheme() === "dark" ? "dark" : "light";
}

export function subscribeTelegramTheme(
  cb: (theme: "light" | "dark") => void,
): () => void {
  const app = webApp();
  if (!app?.onEvent) return () => undefined;
  const handler = () => cb(readTelegramColorScheme());
  app.onEvent("themeChanged", handler);
  return () => app.offEvent?.("themeChanged", handler);
}

/** Tint Telegram chrome with brand page background (not themeParams surfaces). */
export function applyTelegramChrome(bgCssColor: string): void {
  const app = webApp();
  if (!app) return;
  // Best effort per method (spec 0042 AC-4): one throw must not block the rest.
  try {
    app.setHeaderColor?.call(app, bgCssColor);
  } catch {
    /* ignore */
  }
  try {
    app.setBackgroundColor?.call(app, bgCssColor);
  } catch {
    /* ignore */
  }
  try {
    app.setBottomBarColor?.call(app, bgCssColor);
  } catch {
    /* ignore */
  }
}
