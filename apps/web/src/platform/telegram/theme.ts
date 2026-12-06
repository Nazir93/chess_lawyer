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

/** Prefer initData / known platform; bare WebApp object alone is not enough (SDK may exist outside TG). */
export function isTelegramMiniApp(): boolean {
  const app = webApp();
  if (!app) return false;
  if (app.initData && app.initData.length > 0) return true;
  return Boolean(app.platform && app.platform !== "unknown");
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
