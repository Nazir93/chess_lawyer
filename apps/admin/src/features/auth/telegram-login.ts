import type { TelegramLoginBody } from "@lcc/contracts";

export type TelegramLoginUser = TelegramLoginBody;

declare global {
  interface Window {
    onTelegramAdminAuth?: (user: TelegramLoginUser) => void;
  }
}

export function getTelegramBotUsername(): string {
  return import.meta.env.VITE_TELEGRAM_BOT_USERNAME?.replace(/^@/, "") ?? "";
}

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

  window.onTelegramAdminAuth = onAuth;

  const script = document.createElement("script");
  script.async = true;
  script.src = "https://telegram.org/js/telegram-widget.js?22";
  script.setAttribute("data-telegram-login", username);
  script.setAttribute("data-size", "large");
  script.setAttribute("data-radius", "8");
  script.setAttribute("data-onauth", "onTelegramAdminAuth(user)");
  script.setAttribute("data-request-access", "write");
  host.appendChild(script);

  return () => {
    delete window.onTelegramAdminAuth;
    host.replaceChildren();
  };
}
