/** @vitest-environment jsdom */
import { createElement, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readStoredTheme, THEME_STORAGE_KEY, usePlatformTheme } from "./theme.js";

describe("readStoredTheme / usePlatformTheme (spec 0042)", () => {
  let host: HTMLDivElement;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
  });

  afterEach(() => {
    host?.remove();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("defaults to dark when storage is empty (AC-1)", () => {
    expect(readStoredTheme()).toBe("dark");
  });

  it("reads light / dark from storage and rejects garbage (AC-3)", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    expect(readStoredTheme()).toBe("light");
    localStorage.setItem(THEME_STORAGE_KEY, "nope");
    expect(readStoredTheme()).toBe("dark");
  });

  it("falls back to dark when getItem throws (AC-3)", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => undefined,
      removeItem: () => undefined,
      clear: () => undefined,
      key: () => null,
      length: 0,
    });
    expect(readStoredTheme()).toBe("dark");
  });

  it("hook defaults to dark and exposes setTheme (AC-1, AC-6)", async () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    let seenTheme: string | null = null;
    let seenSetter = false;

    function Probe() {
      const { theme, setTheme } = usePlatformTheme();
      useEffect(() => {
        seenTheme = theme;
        seenSetter = typeof setTheme === "function";
      }, [theme, setTheme]);
      return null;
    }

    await act(async () => {
      createRoot(host).render(createElement(Probe));
    });

    expect(seenTheme).toBe("dark");
    expect(seenSetter).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("setTheme persists light and survives a second mount (AC-2, AC-3)", async () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    let api: ReturnType<typeof usePlatformTheme> | null = null;

    function Probe() {
      api = usePlatformTheme();
      return null;
    }

    await act(async () => {
      createRoot(host).render(createElement(Probe));
    });

    await act(async () => {
      api!.setTheme("light");
    });

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");

    host.remove();
    host = document.createElement("div");
    document.body.appendChild(host);
    let remounted: string | null = null;

    function Probe2() {
      const { theme } = usePlatformTheme();
      useEffect(() => {
        remounted = theme;
      }, [theme]);
      return null;
    }

    await act(async () => {
      createRoot(host).render(createElement(Probe2));
    });

    expect(remounted).toBe("light");
  });

  it("keeps in-memory theme when setItem throws (AC-3)", async () => {
    const memory = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: (k: string) => {
        memory.delete(k);
      },
      clear: () => memory.clear(),
      key: () => null,
      length: 0,
    });

    host = document.createElement("div");
    document.body.appendChild(host);
    let api: ReturnType<typeof usePlatformTheme> | null = null;

    function Probe() {
      api = usePlatformTheme();
      return null;
    }

    await act(async () => {
      createRoot(host).render(createElement(Probe));
    });

    await act(async () => {
      expect(() => api!.setTheme("light")).not.toThrow();
    });

    expect(api!.theme).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
