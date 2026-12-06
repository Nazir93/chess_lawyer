/** @vitest-environment jsdom */
import { createElement, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { usePlatformTheme } from "./theme.js";

describe("usePlatformTheme (spec 0041 AC-1)", () => {
  let host: HTMLDivElement;

  afterEach(() => {
    host.remove();
  });

  it("defaults the member app to dark Emerald", async () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    let seen: string | null = null;

    function Probe() {
      const theme = usePlatformTheme();
      useEffect(() => {
        seen = theme;
      }, [theme]);
      return null;
    }

    await act(async () => {
      createRoot(host).render(createElement(Probe));
    });

    expect(seen).toBe("dark");
  });
});
