import { describe, expect, it } from "vitest";
import { installPrimaryAction, showOpenInBrowser } from "./install-cta.js";

describe("installPrimaryAction (P02)", () => {
  it("prefers system install when BIP is available", () => {
    expect(
      installPrimaryAction({
        hasDeferredPrompt: true,
        inTelegramBrowser: true,
        preferOpenBrowser: true,
      }),
    ).toBe("install");
  });

  it("opens system browser first on iOS guide", () => {
    expect(
      installPrimaryAction({
        hasDeferredPrompt: false,
        inTelegramBrowser: false,
        preferOpenBrowser: true,
      }),
    ).toBe("open_browser");
  });

  it("opens system browser inside Telegram", () => {
    expect(
      installPrimaryAction({
        hasDeferredPrompt: false,
        inTelegramBrowser: true,
        preferOpenBrowser: false,
      }),
    ).toBe("open_browser");
  });

  it("copies URL on desktop without BIP", () => {
    expect(
      installPrimaryAction({
        hasDeferredPrompt: false,
        inTelegramBrowser: false,
        preferOpenBrowser: false,
      }),
    ).toBe("copy_url");
  });
});

describe("showOpenInBrowser (P02)", () => {
  it("hides when BIP install is available", () => {
    expect(
      showOpenInBrowser({
        hasDeferredPrompt: true,
        inTelegramBrowser: true,
        preferOpenBrowser: true,
      }),
    ).toBe(false);
  });

  it("shows on iOS even outside Telegram", () => {
    expect(
      showOpenInBrowser({
        hasDeferredPrompt: false,
        inTelegramBrowser: false,
        preferOpenBrowser: true,
      }),
    ).toBe(true);
  });
});
