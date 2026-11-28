import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { Redis } from "ioredis";
import pg from "pg";
import {
  generateTotpCode,
  signInitDataForTests,
  signTelegramLoginForTests,
} from "../../auth/index.js";

const run = Boolean(process.env.DATABASE_URL && process.env.VALKEY_URL);

/**
 * Live HTTP against a running API (PORT, default 3001).
 * Requires INVITE_CODE_PEPPER, MFA_ENCRYPTION_KEY, SUPERADMIN_TELEGRAM_IDS incl. 9003001.
 */
describe.runIf(run)("invites live HTTP", () => {
  const base = `http://127.0.0.1:${process.env.PORT ?? "3001"}`;
  const bot = process.env.TELEGRAM_BOT_TOKEN || "test:live_bot_token";
  const pepper = process.env.INVITE_CODE_PEPPER || "local-invite-pepper-change-me";
  const adminTg = 9_003_001;
  let cookieAdmin = "";

  async function post(
    path: string,
    body: unknown,
    cookie = "",
    origin = "http://localhost:5173",
  ) {
    const res = await fetch(`${base}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
        Origin: origin,
      },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      parsed = null;
    }
    return {
      status: res.status,
      cookie: res.headers.get("set-cookie") ?? "",
      body: parsed,
    };
  }

  async function get(path: string, cookie: string, origin = "http://localhost:5174") {
    const res = await fetch(`${base}${path}`, {
      headers: { Cookie: cookie, Origin: origin },
    });
    const text = await res.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      parsed = null;
    }
    return { status: res.status, body: parsed };
  }

  async function clearRateLimits() {
    const redis = new Redis(process.env.VALKEY_URL!, {
      maxRetriesPerRequest: 1,
      lazyConnect: true,
    });
    await redis.connect();
    const keys = await redis.keys("rl:fail:*");
    if (keys.length) await redis.del(...keys);
    const replay = await redis.keys("auth:login:*");
    if (replay.length) await redis.del(...replay);
    await redis.quit();
  }

  async function ensureVisitor(telegramId: number, username: string) {
    const client = new pg.Client({
      connectionString: process.env.DATABASE_URL,
    });
    await client.connect();
    await client.query(
      `INSERT INTO users (id, telegram_id, telegram_username, status, created_at)
       VALUES (gen_random_uuid(), $1, $2, 'active', now())
       ON CONFLICT (telegram_id) DO UPDATE SET status = 'active', erased_at = NULL`,
      [telegramId, username],
    );
    await client.end();
  }

  async function visitorCookie(telegramId: number, username: string) {
    await ensureVisitor(telegramId, username);
    const now = Math.floor(Date.now() / 1000);
    const initData = signInitDataForTests(
      {
        user: JSON.stringify({ id: telegramId, username }),
        auth_date: String(now),
      },
      bot,
    );
    const auth = await post("/v1/auth/telegram/miniapp", { initData });
    expect(auth.status).toBe(200);
    return auth.cookie.split(";")[0]!;
  }

  beforeAll(async () => {
    await clearRateLimits();
    const client = new pg.Client({
      connectionString: process.env.DATABASE_URL,
    });
    await client.connect();
    await client.query(
      `DELETE FROM admin_mfa WHERE user_id IN (
         SELECT id FROM users WHERE telegram_id = $1
       )`,
      [adminTg],
    );
    await client.query(
      `INSERT INTO users (id, telegram_id, telegram_username, status, created_at)
       VALUES (gen_random_uuid(), $1, 'admin_invite_probe', 'active', now())
       ON CONFLICT (telegram_id) DO UPDATE SET status = 'active', erased_at = NULL`,
      [adminTg],
    );
    await client.query(
      `INSERT INTO roles (id, user_id, role, scope_type, scope_id, granted_by)
       SELECT gen_random_uuid(), u.id, 'superadmin', 'global', NULL, NULL
       FROM users u WHERE u.telegram_id = $1
       AND NOT EXISTS (
         SELECT 1 FROM roles r WHERE r.user_id = u.id AND r.role = 'superadmin' AND r.scope_type = 'global'
       )`,
      [adminTg],
    );
    await client.end();

    const now = Math.floor(Date.now() / 1000);
    const login = await post(
      "/v1/auth/admin/telegram/login",
      signTelegramLoginForTests(
        {
          id: adminTg,
          first_name: "Admin",
          username: "admin_invite_probe",
          auth_date: now,
        },
        bot,
      ),
      "",
      "http://localhost:5174",
    );
    expect(login.status).toBe(200);
    expect(login.body?.status).toBe("mfa_enrollment_required");
    const enrollmentToken = String(login.body?.enrollmentToken);
    const start = await post(
      "/v1/auth/admin/mfa/setup/start",
      { enrollmentToken },
      "",
      "http://localhost:5174",
    );
    const secret = String(start.body?.secret);
    const confirm = await post(
      "/v1/auth/admin/mfa/setup/confirm",
      { enrollmentToken, code: await generateTotpCode(secret) },
      "",
      "http://localhost:5174",
    );
    const verify = await post(
      "/v1/auth/admin/mfa/verify",
      {
        mfaToken: String(confirm.body?.mfaToken),
        code: await generateTotpCode(secret),
      },
      "",
      "http://localhost:5174",
    );
    expect(verify.status).toBe(200);
    cookieAdmin = verify.cookie.split(";")[0]!;
  }, 60_000);

  it("issues named invite, redeems once, rejects second; revoke blocks new code", async () => {
    const issued = await post(
      "/v1/admin/invites",
      { kind: "named", intendedFor: "probe A" },
      cookieAdmin,
      "http://localhost:5174",
    );
    expect(issued.status).toBe(201);
    expect(issued.body?.code).toBeTruthy();
    expect(issued.body?.startParam).toMatch(/^invite_/);
    expect(issued.body).not.toHaveProperty("codeHash");

    const list = await get("/v1/admin/invites", cookieAdmin);
    expect(list.status).toBe(200);
    expect(Array.isArray(list.body?.items)).toBe(true);

    const appCookie = await visitorCookie(9_008_101, "invite_vis_a");
    const redeem = await post(
      "/v1/invites/redeem",
      { code: issued.body?.code },
      appCookie,
    );
    expect(redeem.status).toBe(200);
    expect(redeem.body?.next).toBe("application");

    const again = await post(
      "/v1/invites/redeem",
      { code: issued.body?.code },
      appCookie,
    );
    expect(again.status).toBe(200);
    expect(again.body?.next).toBe("application");

    const issued2 = await post(
      "/v1/admin/invites",
      { kind: "named" },
      cookieAdmin,
      "http://localhost:5174",
    );
    expect(issued2.status).toBe(201);
    const revoke = await post(
      `/v1/admin/invites/${String(issued2.body?.id)}/revoke`,
      {},
      cookieAdmin,
      "http://localhost:5174",
    );
    expect(revoke.status).toBe(204);

    const appCookie2 = await visitorCookie(9_008_102, "invite_vis_b");
    const blocked = await post(
      "/v1/invites/redeem",
      { code: issued2.body?.code },
      appCookie2,
    );
    expect(blocked.status).toBe(401);
    expect(blocked.body?.code).toBe("invite_revoked");
  }, 60_000);

  it("last use concurrent: exactly one success", async () => {
    const issued = await post(
      "/v1/admin/invites",
      { kind: "group", maxUses: 1, intendedFor: "race" },
      cookieAdmin,
      "http://localhost:5174",
    );
    expect(issued.status).toBe(201);
    const code = String(issued.body?.code);

    const c1 = await visitorCookie(9_008_201, "race_a");
    const c2 = await visitorCookie(9_008_202, "race_b");
    const [r1, r2] = await Promise.all([
      post("/v1/invites/redeem", { code }, c1),
      post("/v1/invites/redeem", { code }, c2),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 401]);
    const fail = r1.status === 200 ? r2 : r1;
    expect(["invite_exhausted", "invite_already_redeemed"]).toContain(fail.body?.code);
  }, 60_000);

  it("wrong codes bump fail counter toward rate_limited", async () => {
    await clearRateLimits();
    const appCookie = await visitorCookie(9_008_301, "fail_probe");
    let last = { status: 0, body: null as Record<string, unknown> | null };
    for (let i = 0; i < 5; i += 1) {
      last = await post(
        "/v1/invites/redeem",
        { code: `wrong-code-${i}-${Date.now()}` },
        appCookie,
      );
      if (last.status === 429) break;
      expect(last.status).toBe(401);
      expect(last.body?.code).toBe("invite_invalid");
    }
    expect(last.status).toBe(429);
    expect(last.body?.code).toBe("rate_limited");
  }, 40_000);

  it("app session cannot issue admin invites", async () => {
    const appCookie = await visitorCookie(9_008_401, "no_admin");
    const res = await post(
      "/v1/admin/invites",
      { kind: "named" },
      appCookie,
      "http://localhost:5174",
    );
    expect([401, 403]).toContain(res.status);
  }, 20_000);

  it("hash at rest never stores plaintext", async () => {
    const issued = await post(
      "/v1/admin/invites",
      { kind: "named" },
      cookieAdmin,
      "http://localhost:5174",
    );
    expect(issued.status).toBe(201);
    const code = String(issued.body?.code);
    const expected = createHash("sha256")
      .update(`${code}:${pepper}`, "utf8")
      .digest("hex");
    const client = new pg.Client({
      connectionString: process.env.DATABASE_URL,
    });
    await client.connect();
    const row = await client.query<{ code_hash: string }>(
      `SELECT code_hash FROM invites WHERE id = $1`,
      [issued.body?.id],
    );
    await client.end();
    expect(row.rows[0]?.code_hash).toBe(expected);
    expect(row.rows[0]?.code_hash).not.toBe(code);
  }, 40_000);
});
