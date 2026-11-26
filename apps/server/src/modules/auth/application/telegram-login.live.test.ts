import { describe, expect, it } from "vitest";
import pg from "pg";
import { signTelegramLoginForTests } from "../domain/verify-telegram-login.js";

const run = Boolean(process.env.DATABASE_URL && process.env.VALKEY_URL);

describe.runIf(run)("telegram login live HTTP", () => {
  const base = `http://127.0.0.1:${process.env.PORT ?? "3001"}`;
  const bot = process.env.TELEGRAM_BOT_TOKEN || "test:live_bot_token";

  async function post(payload: unknown) {
    const res = await fetch(`${base}/v1/auth/telegram/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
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

  it("signs in with Login Widget payload and serves /v1/me", async () => {
    const now = Math.floor(Date.now() / 1000);
    const payload = signTelegramLoginForTests(
      {
        id: 9_002_001,
        first_name: "Pwa",
        username: "pwa_probe",
        auth_date: now,
      },
      bot,
    );

    const authRes = await post(payload);
    expect(authRes.status).toBe(200);
    expect(authRes.cookie).toMatch(/__Host-lcc_app=/);
    expect(authRes.body?.userId).toBeTruthy();

    const meRes = await fetch(`${base}/v1/me`, {
      headers: { Cookie: authRes.cookie.split(";")[0]! },
    });
    expect(meRes.status).toBe(200);
  }, 20_000);

  it("re-issues on replay then logout allows same hash again", async () => {
    const now = Math.floor(Date.now() / 1000);
    const payload = signTelegramLoginForTests(
      {
        id: 9_002_010,
        first_name: "Replay",
        auth_date: now,
      },
      bot,
    );
    const first = await post(payload);
    expect(first.status).toBe(200);
    const replay = await post(payload);
    expect(replay.status).toBe(200);
    const logout = await fetch(`${base}/v1/auth/logout`, {
      method: "POST",
      headers: { Cookie: replay.cookie.split(";")[0]! },
    });
    expect(logout.status).toBe(204);
    const after = await post(payload);
    expect(after.status).toBe(200);
  }, 20_000);

  it("refuses blocked accounts", async () => {
    const blockedTg = 9_002_011;
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await client.query(
      `INSERT INTO users (id, telegram_id, telegram_username, status, created_at)
       VALUES (gen_random_uuid(), $1, 'blocked_pwa', 'blocked', now())
       ON CONFLICT (telegram_id) DO UPDATE SET status = 'blocked', erased_at = NULL`,
      [blockedTg],
    );
    await client.end();

    const now = Math.floor(Date.now() / 1000);
    const res = await post(
      signTelegramLoginForTests(
        { id: blockedTg, first_name: "Blocked", auth_date: now },
        bot,
      ),
    );
    expect(res.status).toBe(403);
    expect(res.body?.code).toBe("account_blocked");
  }, 20_000);
});
