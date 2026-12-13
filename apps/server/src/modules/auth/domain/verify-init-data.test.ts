import { describe, expect, it } from "vitest";
import { signInitDataForTests, verifyInitData } from "./verify-init-data.js";

const BOT = "123456:ABC-DEF_test_token_for_unit_tests";
const now = 1_700_000_000;
const maxAgeSeconds = 24 * 60 * 60;

function userField(partial: { id: number; username?: string; first_name?: string }) {
  return JSON.stringify({
    id: partial.id,
    first_name: partial.first_name ?? "Ada",
    username: partial.username,
  });
}

describe("verifyInitData", () => {
  it("accepts a valid signed blob", () => {
    const initData = signInitDataForTests(
      {
        user: userField({ id: 42, username: "ada" }),
        auth_date: String(now - 60),
      },
      BOT,
    );
    const result = verifyInitData(initData, {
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

  it("rejects a tampered hash", () => {
    const initData = signInitDataForTests(
      {
        user: userField({ id: 1 }),
        auth_date: String(now - 10),
      },
      BOT,
    );
    const bad = initData.replace(/hash=[0-9a-f]+/i, `hash=${"0".repeat(64)}`);
    expect(
      verifyInitData(bad, { botToken: BOT, maxAgeSeconds, nowSeconds: now }),
    ).toEqual({ ok: false, code: "initdata_invalid" });
  });

  it("rejects a short hash without throwing", () => {
    const initData = signInitDataForTests(
      {
        user: userField({ id: 1 }),
        auth_date: String(now - 10),
      },
      BOT,
    );
    const bad = initData.replace(/hash=[0-9a-f]+/i, "hash=abcd");
    expect(
      verifyInitData(bad, { botToken: BOT, maxAgeSeconds, nowSeconds: now }),
    ).toEqual({ ok: false, code: "initdata_invalid" });
  });

  it("normalizes uppercase hash and still verifies", () => {
    const initData = signInitDataForTests(
      {
        user: userField({ id: 7 }),
        auth_date: String(now - 10),
      },
      BOT,
    );
    const upper = initData.replace(
      /hash=([0-9a-f]+)/i,
      (_, h: string) => `hash=${h.toUpperCase()}`,
    );
    const result = verifyInitData(upper, {
      botToken: BOT,
      maxAgeSeconds,
      nowSeconds: now,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.hash).toBe(result.hash.toLowerCase());
  });

  it("rejects stale auth_date", () => {
    const initData = signInitDataForTests(
      {
        user: userField({ id: 1 }),
        auth_date: String(now - maxAgeSeconds - 1),
      },
      BOT,
    );
    expect(
      verifyInitData(initData, {
        botToken: BOT,
        maxAgeSeconds,
        nowSeconds: now,
      }),
    ).toEqual({ ok: false, code: "initdata_stale" });
  });

  it("rejects auth_date too far in the future", () => {
    const initData = signInitDataForTests(
      {
        user: userField({ id: 1 }),
        auth_date: String(now + 120),
      },
      BOT,
    );
    expect(
      verifyInitData(initData, {
        botToken: BOT,
        maxAgeSeconds,
        nowSeconds: now,
        futureSkewSeconds: 60,
      }),
    ).toEqual({ ok: false, code: "initdata_invalid" });
  });

  it("accepts a plus in the display name without double-decoding", () => {
    const initData = signInitDataForTests(
      {
        user: userField({ id: 9, first_name: "A+B" }),
        auth_date: String(now - 5),
      },
      BOT,
    );
    expect(
      verifyInitData(initData, {
        botToken: BOT,
        maxAgeSeconds,
        nowSeconds: now,
      }).ok,
    ).toBe(true);
  });

  it("includes signature in the HMAC check string (Bot API 7+ clients)", () => {
    const withSig = signInitDataForTests(
      {
        user: userField({ id: 11 }),
        auth_date: String(now - 5),
        query_id: "AAE",
        signature: "dGVzdC1zaWduYXR1cmU",
      },
      BOT,
    );
    expect(withSig).toContain("signature=");
    expect(
      verifyInitData(withSig, {
        botToken: BOT,
        maxAgeSeconds,
        nowSeconds: now,
      }).ok,
    ).toBe(true);

    // Signing without signature then appending one must fail (old wrong oracle).
    const noSig = signInitDataForTests(
      {
        user: userField({ id: 11 }),
        auth_date: String(now - 5),
        query_id: "AAE",
      },
      BOT,
    );
    const forged = `${noSig}&signature=dGVzdC1zaWduYXR1cmU`;
    expect(
      verifyInitData(forged, {
        botToken: BOT,
        maxAgeSeconds,
        nowSeconds: now,
      }),
    ).toEqual({ ok: false, code: "initdata_invalid" });
  });

  it("rejects empty or oversized payloads", () => {
    expect(
      verifyInitData("", { botToken: BOT, maxAgeSeconds, nowSeconds: now }),
    ).toEqual({ ok: false, code: "initdata_invalid" });
    expect(
      verifyInitData("x".repeat(4097), {
        botToken: BOT,
        maxAgeSeconds,
        nowSeconds: now,
      }),
    ).toEqual({ ok: false, code: "initdata_invalid" });
  });
});
