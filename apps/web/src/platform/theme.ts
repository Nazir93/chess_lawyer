import { useEffect } from "react";
import type { ThemeMode } from "@lcc/ui";
import {
  applyTelegramChrome,
  isTelegramMiniApp,
  subscribeTelegramTheme,
} from "./telegram/theme.js";

function readResolvedBg(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--lcc-bg").trim();
}

/**
 * Member app theme (spec 0041 / Q25): dark Emerald by default.
 * Light tokens remain; profile toggle is a follow-up (then wire setter +
 * platform/pwa theme helpers again). Still sync Telegram chrome colors.
 */
export function usePlatformTheme(): ThemeMode {
  const theme: ThemeMode = "dark";

  useEffect(() => {
    if (!isTelegramMiniApp()) return;
    const bg = readResolvedBg();
    if (bg) applyTelegramChrome(bg);
    return subscribeTelegramTheme(() => {
      const nextBg = readResolvedBg();
      if (nextBg) applyTelegramChrome(nextBg);
    });
  }, []);

  return theme;
}
