import { describe, expect, it } from "vitest";
import {
  signTelegramLoginForTests,
  verifyTelegramLogin,
} from "./verify-telegram-login.js";

const BOT = "123456:ABC-login_widget_test_token";
const now = 1_700_000_000;
const maxAgeSeconds = 24 * 60 * 60;

describe("verifyTelegramLogin", () => {
  it("accepts a valid signed payload", () => {
    const payload = signTelegramLoginForTests(
      {
        id: 42,
        first_name: "Ada",
        username: "ada",
        auth_date: now - 60,
      },
      BOT,
    );
    const result = verifyTelegramLogin(payload, {
      botToken: BOT,
      maxAgeSeconds,
      nowSeconds: now,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.user.id).toBe(42);
      expect(result.user.username).toBe("ada");
      expect(result.hash).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it("omits empty optional fields from the signature", () => {
    const withEmpty = signTelegramLoginForTests(
      {
        id: 7,
        first_name: "Bob",
        username: "",
        photo_url: "",
        auth_date: now - 10,
      },
      BOT,
    );
    expect(
      verifyTelegramLogin(withEmpty, {
        botToken: BOT,
        maxAgeSeconds,
        nowSeconds: now,
      }).ok,
    ).toBe(true);
  });

  it("rejects a tampered hash", () => {
    const payload = signTelegramLoginForTests(
      { id: 1, first_name: "X", auth_date: now - 10 },
      BOT,
    );
    payload.hash = "0".repeat(64);
    expect(
      verifyTelegramLogin(payload, {
        botToken: BOT,
        maxAgeSeconds,
        nowSeconds: now,
      }),
    ).toEqual({ ok: false, code: "login_invalid" });
  });

  it("rejects a short hash", () => {
    expect(
      verifyTelegramLogin(
        {
          id: 1,
          first_name: "X",
          auth_date: now - 10,
          hash: "abcd",
        },
        { botToken: BOT, maxAgeSeconds, nowSeconds: now },
      ),
    ).toEqual({ ok: false, code: "login_invalid" });
  });

  it("rejects stale auth_date", () => {
    const payload = signTelegramLoginForTests(
      { id: 1, first_name: "X", auth_date: now - 40 * 3600 },
      BOT,
    );
    expect(
      verifyTelegramLogin(payload, {
        botToken: BOT,
        maxAgeSeconds,
        nowSeconds: now,
      }),
    ).toEqual({ ok: false, code: "login_stale" });
  });

  it("rejects future auth_date beyond skew", () => {
    const payload = signTelegramLoginForTests(
      { id: 1, first_name: "X", auth_date: now + 3600 },
      BOT,
    );
    expect(
      verifyTelegramLogin(payload, {
        botToken: BOT,
        maxAgeSeconds,
        nowSeconds: now,
      }),
    ).toEqual({ ok: false, code: "login_invalid" });
  });

  it("normalizes uppercase hash", () => {
    const payload = signTelegramLoginForTests(
      { id: 9, first_name: "C", auth_date: now - 5 },
      BOT,
    );
    payload.hash = payload.hash.toUpperCase();
    const result = verifyTelegramLogin(payload, {
      botToken: BOT,
      maxAgeSeconds,
      nowSeconds: now,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.hash).toBe(payload.hash.toLowerCase());
  });
});
