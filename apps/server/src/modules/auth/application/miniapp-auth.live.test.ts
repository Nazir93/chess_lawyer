import { describe, expect, it } from "vitest";
import pg from "pg";
import { signInitDataForTests } from "../domain/verify-init-data.js";

const run = Boolean(process.env.DATABASE_URL && process.env.VALKEY_URL);

/**
 * Live HTTP check against a running API (PORT, default 3001).
 * Start: PORT=3001 TELEGRAM_BOT_TOKEN=test:token DEV_SESSION_ISSUER=0 pnpm --filter @lcc/server start:api
 */
describe.runIf(run)("miniapp auth live HTTP", () => {
  const base = `http://127.0.0.1:${process.env.PORT ?? "3001"}`;
  const bot = process.env.TELEGRAM_BOT_TOKEN || "test:live_bot_token";

  async function post(initData: string) {
    const res = await fetch(`${base}/v1/auth/telegram/miniapp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ initData }),
    });
    const body = (await res.json().catch(() => null)) as {
      code?: string;
      userId?: string;
      base?: string;
    } | null;
    return {
      status: res.status,
      cookie: res.headers.get("set-cookie") ?? "",
      body,
    };
  }

  it("signs in with valid initData and serves /v1/me", async () => {
    const now = Math.floor(Date.now() / 1000);
    const initData = signInitDataForTests(
      {
        user: JSON.stringify({ id: 9_001_001, username: "live_probe" }),
        auth_date: String(now),
      },
      bot,
    );

    const authRes = await post(initData);
    expect(authRes.status).toBe(200);
    expect(authRes.cookie).toMatch(/__Host-lcc_app=/);
    expect(authRes.cookie).toMatch(/HttpOnly/);
    expect(authRes.cookie).toMatch(/Secure/);
    expect(authRes.body?.userId).toBeTruthy();
    expect(authRes.body?.base).toBeTruthy();

    const meRes = await fetch(`${base}/v1/me`, {
      headers: { Cookie: authRes.cookie.split(";")[0]! },
    });
    expect(meRes.status).toBe(200);
  }, 20_000);

  it("rejects bad and short hashes with initdata_invalid", async () => {
    const now = Math.floor(Date.now() / 1000);
    const bad = await post(
      `user=%7B%22id%22%3A1%7D&auth_date=${now}&hash=${"a".repeat(64)}`,
    );
    expect(bad.status).toBe(401);
    expect(bad.body?.code).toBe("initdata_invalid");

    const short = await post(`user=%7B%22id%22%3A1%7D&auth_date=${now}&hash=abcd`);
    expect(short.status).toBe(401);
    expect(short.body?.code).toBe("initdata_invalid");
  }, 20_000);

  it("rejects stale auth_date with initdata_stale", async () => {
    const now = Math.floor(Date.now() / 1000);
    const initData = signInitDataForTests(
      {
        user: JSON.stringify({ id: 9_001_020 }),
        auth_date: String(now - 40 * 3600),
      },
      bot,
    );
    const res = await post(initData);
    expect(res.status).toBe(401);
    expect(res.body?.code).toBe("initdata_stale");
  }, 20_000);

  it("re-issues on replay then logout clears replay for fresh sign-in", async () => {
    const now = Math.floor(Date.now() / 1000);
    const initData = signInitDataForTests(
      {
        user: JSON.stringify({ id: 9_001_021, username: "logout_live" }),
        auth_date: String(now),
      },
      bot,
    );
    const first = await post(initData);
    expect(first.status).toBe(200);
    const replay = await post(initData);
    expect(replay.status).toBe(200);
    const cookie = replay.cookie.split(";")[0]!;
    const logout = await fetch(`${base}/v1/auth/logout`, {
      method: "POST",
      headers: { Cookie: cookie },
    });
    expect(logout.status).toBe(204);

    // Same initData (same hash) must work again after logout cleared the replay key.
    const after = await post(initData);
    expect(after.status).toBe(200);
  }, 20_000);

  it("refuses blocked accounts with account_blocked", async () => {
    const blockedTg = 9_001_022;
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await client.query(
      `INSERT INTO users (id, telegram_id, telegram_username, status, created_at)
       VALUES (gen_random_uuid(), $1, 'blocked_live', 'blocked', now())
       ON CONFLICT (telegram_id) DO UPDATE SET status = 'blocked', erased_at = NULL`,
      [blockedTg],
    );
    await client.end();

    const now = Math.floor(Date.now() / 1000);
    const res = await post(
      signInitDataForTests(
        {
          user: JSON.stringify({ id: blockedTg, username: "blocked_live" }),
          auth_date: String(now),
        },
        bot,
      ),
    );
    expect(res.status).toBe(403);
    expect(res.body?.code).toBe("account_blocked");
  }, 20_000);
});
