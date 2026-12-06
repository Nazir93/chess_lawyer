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

  it("reads WebApp.initData when present", () => {
    (globalThis as { window?: unknown }).window = {
      Telegram: { WebApp: { initData: "query_id=1&user=%7B%7D" } },
    };
    expect(getInitData()).toBe("query_id=1&user=%7B%7D");
  });

  it("falls back to tgWebAppData in the location hash", async () => {
    const { initDataFromLocationHash } = await import("./init-data.js");
    expect(
      initDataFromLocationHash(
        "#tgWebAppData=query_id%3D1%26user%3D%257B%257D&tgWebAppPlatform=ios",
      ),
    ).toBe("query_id=1&user=%7B%7D");
  });

  it("calls ready when available", () => {
    let called = false;
    (globalThis as { window?: unknown }).window = {
      Telegram: {
        WebApp: {
          ready() {
            called = true;
          },
        },
      },
    };
    notifyTelegramReady();
    expect(called).toBe(true);
  });
});
