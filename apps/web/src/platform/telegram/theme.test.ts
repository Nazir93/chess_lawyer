import { describe, expect, it } from "vitest";
import {
  applyTelegramChrome,
  isTelegramMiniApp,
  readTelegramColorScheme,
  subscribeTelegramTheme,
} from "./theme.js";

describe("telegram theme bridge", () => {
  it("maps dark colorScheme to dark", () => {
    expect(readTelegramColorScheme(() => "dark")).toBe("dark");
  });

  it("defaults missing colorScheme to light", () => {
    expect(readTelegramColorScheme(() => undefined)).toBe("light");
  });

  it("detects Mini App via initData, not bare WebApp", () => {
    (globalThis as { window?: unknown }).window = {
      Telegram: { WebApp: { platform: "unknown" } },
      location: { hash: "" },
    };
    expect(isTelegramMiniApp()).toBe(false);
    (globalThis as { window?: unknown }).window = {
      Telegram: { WebApp: { initData: "query_id=1" } },
      location: { hash: "" },
    };
    expect(isTelegramMiniApp()).toBe(true);
  });

  it("applies brand bg to Telegram chrome setters with this binding", () => {
    const calls: string[] = [];
    (globalThis as { window?: unknown }).window = {
      Telegram: {
        WebApp: {
          setHeaderColor(c: string) {
            calls.push(`h:${c}`);
          },
          setBackgroundColor(c: string) {
            calls.push(`b:${c}`);
          },
          setBottomBarColor(c: string) {
            calls.push(`bb:${c}`);
          },
        },
      },
    };
    applyTelegramChrome("#142b25");
    expect(calls).toEqual(["h:#142b25", "b:#142b25", "bb:#142b25"]);
  });

  it("keeps applying chrome when one setter throws (spec 0042 AC-4)", () => {
    const calls: string[] = [];
    (globalThis as { window?: unknown }).window = {
      Telegram: {
        WebApp: {
          setHeaderColor() {
            throw new Error("header failed");
          },
          setBackgroundColor(c: string) {
            calls.push(`b:${c}`);
          },
          setBottomBarColor(c: string) {
            calls.push(`bb:${c}`);
          },
        },
      },
    };
    expect(() => applyTelegramChrome("#0a1f1a")).not.toThrow();
    expect(calls).toEqual(["b:#0a1f1a", "bb:#0a1f1a"]);
  });

  it("subscribes to themeChanged", () => {
    let handler: (() => void) | undefined;
    (globalThis as { window?: unknown }).window = {
      Telegram: {
        WebApp: {
          colorScheme: "light",
          initData: "x",
          onEvent: (_e: string, h: () => void) => {
            handler = h;
          },
          offEvent: () => undefined,
        },
      },
    };
    const seen: string[] = [];
    const unsub = subscribeTelegramTheme((t) => seen.push(t));
    (
      window as unknown as { Telegram: { WebApp: { colorScheme: string } } }
    ).Telegram.WebApp.colorScheme = "dark";
    handler?.();
    expect(seen).toEqual(["dark"]);
    unsub();
  });
});
