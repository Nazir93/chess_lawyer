import { useEffect, useState } from "react";
import { applyThemeRoot, type ThemeMode } from "@lcc/ui";
import {
  applyTelegramChrome,
  isTelegramMiniApp,
  subscribeTelegramTheme,
} from "./telegram/theme.js";

export const THEME_STORAGE_KEY = "lcc.theme";

function readResolvedBg(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--lcc-bg").trim();
}

/** Sync resolve: valid storage → that mode; missing / invalid / throw → dark (0042 / Q25). */
export function readStoredTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    // private mode / blocked storage
  }
  return "dark";
}

function persistTheme(next: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // keep in-memory choice for the session
  }
}

function syncTelegramChrome(): void {
  if (!isTelegramMiniApp()) return;
  const bg = readResolvedBg();
  if (bg) applyTelegramChrome(bg);
}

export type PlatformTheme = {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
};

/**
 * Member app theme (spec 0042 / Q25): dark Emerald by default; profile can switch to light.
 * Preference is device-local (`lcc.theme`). Telegram / system scheme do not override.
 */
export function usePlatformTheme(): PlatformTheme {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const initial = readStoredTheme();
    if (typeof document !== "undefined") {
      applyThemeRoot(initial);
    }
    return initial;
  });

  const setTheme = (next: ThemeMode) => {
    setThemeState(next);
    applyThemeRoot(next);
    persistTheme(next);
  };

  useEffect(() => {
    applyThemeRoot(theme);
    syncTelegramChrome();
    if (!isTelegramMiniApp()) return;
    return subscribeTelegramTheme(() => {
      syncTelegramChrome();
    });
  }, [theme]);

  return { theme, setTheme };
}
