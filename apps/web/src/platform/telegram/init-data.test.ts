import { afterEach, describe, expect, it } from "vitest";
import { getInitData, notifyTelegramReady } from "./init-data.js";

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

describe("getInitData", () => {
  it("returns empty string outside Telegram", () => {
    (globalThis as { window?: unknown }).window = {};
    expect(getInitData()).toBe("");
  });

  it("reads WebApp.initData when present without rewriting it", () => {
    (globalThis as { window?: unknown }).window = {
      Telegram: { WebApp: { initData: "query_id=1&user=%7B%7D&foo=1" } },
    };
    expect(getInitData()).toBe("query_id=1&user=%7B%7D&foo=1");
  });

  it("falls back to tgWebAppData in the location hash", async () => {
    const { initDataFromLocationHash } = await import("./init-data.js");
    expect(
      initDataFromLocationHash(
        "#tgWebAppData=query_id%3D1%26user%3D%257B%257D%26hash%3Dabcd&tgWebAppPlatform=ios",
      ),
    ).toBe("hash=abcd&query_id=1&user=%7B%7D");
  });

  it("drops tgWebApp shell keys and keeps unknown signed keys", async () => {
    const { initDataFromLocationHash, sanitizeInitData } =
      await import("./init-data.js");
    expect(
      sanitizeInitData(
        "user=%7B%7D&auth_date=1&hash=ab&tgWebAppVersion=8.0&signature=x&foo=1",
      ),
    ).toBe("auth_date=1&foo=1&hash=ab&signature=x&user=%7B%7D");
    expect(
      initDataFromLocationHash("#user=%7B%7D&auth_date=1&hash=ab&tgWebAppVersion=8.0"),
    ).toBe("auth_date=1&hash=ab&user=%7B%7D");
  });

  it("calls ready and expand when available", () => {
    let ready = false;
    let expanded = false;
    let fullscreen = false;
    (globalThis as { window?: unknown }).window = {
      Telegram: {
        WebApp: {
          ready() {
            ready = true;
          },
          expand() {
            expanded = true;
          },
          isVersionAtLeast: () => true,
          requestFullscreen() {
            fullscreen = true;
          },
          onEvent() {
            /* subscribe */
          },
        },
      },
    };
    notifyTelegramReady();
    expect(ready).toBe(true);
    expect(expanded).toBe(true);
    expect(fullscreen).toBe(true);
  });
});
