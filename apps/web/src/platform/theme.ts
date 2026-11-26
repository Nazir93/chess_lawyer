import { useEffect, useState } from "react";
import type { ThemeMode } from "@lcc/ui";
import { readSystemColorScheme, subscribeSystemColorScheme } from "./pwa/theme.js";
import {
  applyTelegramChrome,
  isTelegramMiniApp,
  readTelegramColorScheme,
  subscribeTelegramTheme,
} from "./telegram/theme.js";

function readResolvedBg(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--lcc-bg").trim();
}

/** Single theme source for App: Telegram Mini App vs system/PWA. */
export function usePlatformTheme(): ThemeMode {
  const [theme, setTheme] = useState<ThemeMode>(() =>
    isTelegramMiniApp() ? readTelegramColorScheme() : readSystemColorScheme(),
  );

  useEffect(() => {
    if (isTelegramMiniApp()) {
      setTheme(readTelegramColorScheme());
      const bg = readResolvedBg();
      if (bg) applyTelegramChrome(bg);
      return subscribeTelegramTheme((next) => {
        setTheme(next);
      });
    }
    return subscribeSystemColorScheme(setTheme);
  }, []);

  useEffect(() => {
    if (!isTelegramMiniApp()) return;
    const bg = readResolvedBg();
    if (bg) applyTelegramChrome(bg);
  }, [theme]);

  return theme;
}
