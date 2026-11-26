import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INSTALL_DISMISS_KEY,
  dismissInstallPrompt,
  getTelegramBotUsername,
  isInstallDismissed,
} from "./telegram-login.js";

const memory = new Map<string, string>();

beforeEach(() => {
  memory.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value);
    },
    removeItem: (key: string) => {
      memory.delete(key);
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("pwa telegram-login helpers", () => {
  it("reads bot username as a string", () => {
    expect(typeof getTelegramBotUsername()).toBe("string");
  });

  it("persists install dismiss flag", () => {
    expect(isInstallDismissed()).toBe(false);
    dismissInstallPrompt();
    expect(isInstallDismissed()).toBe(true);
    expect(memory.get(INSTALL_DISMISS_KEY)).toBe("1");
  });
});
