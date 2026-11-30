type TelegramWebAppChrome = {
  BackButton?: {
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  enableClosingConfirmation?: () => void;
  disableClosingConfirmation?: () => void;
  disableVerticalSwipes?: () => void;
  enableVerticalSwipes?: () => void;
  HapticFeedback?: {
    impactOccurred: (style: "light" | "medium" | "heavy" | "rigid" | "soft") => void;
    notificationOccurred: (type: "error" | "success" | "warning") => void;
  };
};

type TelegramWindow = Window & {
  Telegram?: { WebApp?: TelegramWebAppChrome };
};

function webApp(): TelegramWebAppChrome | undefined {
  return (window as TelegramWindow).Telegram?.WebApp;
}

/** Mini App chrome while a face to face clock is on screen. */
export function bindClockChrome(onBack: () => void): () => void {
  const tg = webApp();
  const back = tg?.BackButton;
  back?.show();
  back?.onClick(onBack);
  tg?.enableClosingConfirmation?.();
  tg?.disableVerticalSwipes?.();
  return () => {
    back?.offClick(onBack);
    back?.hide();
    tg?.disableClosingConfirmation?.();
    tg?.enableVerticalSwipes?.();
  };
}

export function hapticMove(): void {
  try {
    webApp()?.HapticFeedback?.impactOccurred("medium");
  } catch {
    /* ignore */
  }
}

export function hapticFlag(): void {
  try {
    webApp()?.HapticFeedback?.notificationOccurred("warning");
  } catch {
    /* ignore */
  }
}

export async function requestWakeLock(): Promise<WakeLockSentinel | null> {
  try {
    if (!("wakeLock" in navigator)) return null;
    return await navigator.wakeLock.request("screen");
  } catch {
    return null;
  }
}
