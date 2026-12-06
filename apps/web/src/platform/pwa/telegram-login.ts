import type { TelegramLoginBody } from "@lcc/contracts";

export type TelegramLoginUser = TelegramLoginBody;

declare global {
  interface Window {
    onTelegramAuth?: (user: TelegramLoginUser) => void;
  }
}

/** Public bot username for the Login Widget (no token). */
export function getTelegramBotUsername(): string {
  const fromWindow =
    typeof window !== "undefined"
      ? String(
          (window as unknown as { __LCC_BOT__?: string }).__LCC_BOT__ ?? "",
        ).replace(/^@/, "")
      : "";
  if (fromWindow) return fromWindow;
  return import.meta.env.VITE_TELEGRAM_BOT_USERNAME?.replace(/^@/, "") ?? "";
}

/**
 * Mounts the official Telegram Login Widget into `host`.
 * Returns a cleanup that removes the script and global callback.
 */
export function mountTelegramLoginWidget(
  host: HTMLElement,
  onAuth: (user: TelegramLoginUser) => void,
): () => void {
  const username = getTelegramBotUsername();
  host.replaceChildren();

  if (!username) {
    const p = document.createElement("p");
    p.textContent = "Telegram Login is not configured";
    host.appendChild(p);
    return () => {
      host.replaceChildren();
    };
  }

  window.onTelegramAuth = onAuth;

  // Login Widget mutates window.Telegram; keep Mini App WebApp if the SDK already set it.
  const prior = (window as unknown as { Telegram?: { WebApp?: unknown } }).Telegram;
  const priorWebApp = prior?.WebApp;

  const script = document.createElement("script");
  script.async = true;
  script.src = "https://telegram.org/js/telegram-widget.js?22";
  script.setAttribute("data-telegram-login", username);
  script.setAttribute("data-size", "large");
  script.setAttribute("data-radius", "8");
  script.setAttribute("data-onauth", "onTelegramAuth(user)");
  script.setAttribute("data-request-access", "write");
  script.addEventListener("load", () => {
    const tg = (window as unknown as { Telegram?: { WebApp?: unknown } }).Telegram;
    if (
      tg &&
      priorWebApp &&
      !(tg.WebApp && typeof tg.WebApp === "object" && "initData" in tg.WebApp)
    ) {
      tg.WebApp = priorWebApp;
    }
  });
  host.appendChild(script);

  return () => {
    delete window.onTelegramAuth;
    host.replaceChildren();
  };
}

export function isStandalonePwa(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator &&
      Boolean((navigator as { standalone?: boolean }).standalone))
  );
}

export function isLikelyTelegramInAppBrowser(): boolean {
  const ua = navigator.userAgent || "";
  return (
    /Telegram/i.test(ua) &&
    !(window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram
      ?.WebApp?.initData
  );
}

export const INSTALL_DISMISS_KEY = "lcc.pwaInstallDismissed";

export function isInstallDismissed(): boolean {
  try {
    return localStorage.getItem(INSTALL_DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissInstallPrompt(): void {
  try {
    localStorage.setItem(INSTALL_DISMISS_KEY, "1");
  } catch {
    /* ignore quota */
  }
}

/**
 * Clears runtime Cache Storage entries on logout.
 * Keeps Workbox precache (shell) so P04 offline still works.
 */
export async function clearAppCaches(): Promise<void> {
  if (!("caches" in window)) return;
  const keys = await caches.keys();
  await Promise.all(
    keys
      .filter((key) => !key.includes("workbox-precache"))
      .map((key) => caches.delete(key)),
  );
  /* push unsubscribe is handled in logoutSession → disableWebPushLocalAndServer */
}
