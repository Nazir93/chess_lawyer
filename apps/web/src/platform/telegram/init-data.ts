type TelegramWebApp = {
  initData?: string;
  ready?: () => void;
};

type TelegramWindow = Window & {
  Telegram?: { WebApp?: TelegramWebApp };
};

/** Signed initData string only. Never use initDataUnsafe for auth. */
export function getInitData(): string {
  const webApp = (window as TelegramWindow).Telegram?.WebApp;
  return webApp?.initData ?? "";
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
