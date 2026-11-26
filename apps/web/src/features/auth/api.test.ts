import { afterEach, describe, expect, it, vi } from "vitest";
import { authMiniApp, fetchMe } from "./api.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("auth api client", () => {
  it("returns ok me payload on 200", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ userId: "u1", base: "visitor" }),
      }),
    );
    await expect(fetchMe()).resolves.toEqual({
      ok: true,
      data: { userId: "u1", base: "visitor" },
    });
  });

  it("maps 401 me to not ok without throwing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
      }),
    );
    await expect(fetchMe()).resolves.toEqual({ ok: false, status: 401 });
  });

  it("marks network failures on me", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(fetchMe()).resolves.toEqual({
      ok: false,
      status: 0,
      network: true,
    });
  });

  it("returns auth error codes from the API body", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
        json: async () => ({
          code: "initdata_invalid",
          message: "Invalid Telegram data",
        }),
      }),
    );
    await expect(authMiniApp("x")).resolves.toMatchObject({
      ok: false,
      status: 401,
      code: "initdata_invalid",
    });
  });

  it("marks network failures on miniapp auth", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(authMiniApp("x")).resolves.toMatchObject({
      ok: false,
      network: true,
    });
  });
});
