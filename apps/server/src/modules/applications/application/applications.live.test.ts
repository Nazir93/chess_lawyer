import { beforeAll, describe, expect, it } from "vitest";
import { Redis } from "ioredis";
import pg from "pg";
import {
  generateTotpCode,
  signInitDataForTests,
  signTelegramLoginForTests,
} from "../../auth/index.js";

const run = Boolean(process.env.DATABASE_URL && process.env.VALKEY_URL);

describe.runIf(run)("applications live HTTP", () => {
  const base = `http://127.0.0.1:${process.env.PORT ?? "3001"}`;
  const bot = process.env.TELEGRAM_BOT_TOKEN || "test:live_bot_token";
  const adminTg = 9_003_001;
  const candTg = 9_009_201;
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

  async function get(path: string, cookie: string, origin = "http://localhost:5173") {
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

  async function patch(path: string, body: unknown, cookie: string) {
    const res = await fetch(`${base}${path}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: "http://localhost:5173",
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

  beforeAll(async () => {
    await clearRateLimits();
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await client.query(
      `DELETE FROM application_messages WHERE application_id IN (
        SELECT id FROM applications WHERE user_id IN (SELECT id FROM users WHERE telegram_id=$1)
      )`,
      [candTg],
    );
    await client.query(
      `DELETE FROM applications WHERE user_id IN (SELECT id FROM users WHERE telegram_id=$1)`,
      [candTg],
    );
    await client.query(
      `DELETE FROM memberships WHERE user_id IN (SELECT id FROM users WHERE telegram_id=$1)`,
      [candTg],
    );
    await client.query(
      `DELETE FROM profiles WHERE user_id IN (SELECT id FROM users WHERE telegram_id=$1)`,
      [candTg],
    );
    await client.query(
      `DELETE FROM invite_redemptions WHERE user_id IN (SELECT id FROM users WHERE telegram_id=$1)`,
      [candTg],
    );
    await client.query(
      `DELETE FROM consents WHERE user_id IN (SELECT id FROM users WHERE telegram_id=$1)`,
      [candTg],
    );
    await client.query(
      `DELETE FROM admin_mfa WHERE user_id IN (SELECT id FROM users WHERE telegram_id=$1)`,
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
          username: "admin_app_live",
          auth_date: now,
        },
        bot,
      ),
      "",
      "http://localhost:5174",
    );
    const enrollmentToken = String(login.body?.enrollmentToken ?? "");
    const start = await post(
      "/v1/auth/admin/mfa/setup/start",
      { enrollmentToken },
      "",
      "http://localhost:5174",
    );
    const secret = String(start.body?.secret ?? "");
    const confirm = await post(
      "/v1/auth/admin/mfa/setup/confirm",
      { enrollmentToken, code: await generateTotpCode(secret) },
      "",
      "http://localhost:5174",
    );
    const verify = await post(
      "/v1/auth/admin/mfa/verify",
      {
        mfaToken: String(confirm.body?.mfaToken ?? ""),
        code: await generateTotpCode(secret),
      },
      "",
      "http://localhost:5174",
    );
    cookieAdmin = verify.cookie.split(";")[0] ?? "";
    expect(cookieAdmin.length).toBeGreaterThan(0);
  }, 60_000);

  it("create → 409 on second create → submit with consents → approve grants membership", async () => {
    const now = Math.floor(Date.now() / 1000);
    const issued = await post(
      "/v1/admin/invites",
      { kind: "named", intendedFor: "app-live" },
      cookieAdmin,
      "http://localhost:5174",
    );
    expect(issued.status).toBe(201);
    const code = String(issued.body?.code ?? "");

    const initData = signInitDataForTests(
      {
        user: JSON.stringify({ id: candTg, username: "app_live" }),
        auth_date: String(now),
      },
      bot,
    );
    const auth = await post("/v1/auth/telegram/miniapp", { initData });
    const appCookie = auth.cookie.split(";")[0] ?? "";
    expect(auth.status).toBe(200);

    const redeem = await post("/v1/invites/redeem", { code }, appCookie);
    expect(redeem.status).toBe(200);

    const create1 = await post("/v1/applications", {}, appCookie);
    expect(create1.status).toBe(201);
    expect(create1.body?.status).toBe("draft");

    const create2 = await post("/v1/applications", {}, appCookie);
    expect(create2.status).toBe(409);
    expect(create2.body?.code).toBe("application_already_open");

    await patch(
      "/v1/applications/me",
      {
        fullName: "Live Candidate",
        professionalCategory: "advocate",
        about: "chess",
        contact: "@live",
      },
      appCookie,
    );
    const noConsent = await post("/v1/applications/me/submit", {}, appCookie);
    expect(noConsent.status).toBe(422);
    expect(noConsent.body?.code).toBe("consent_required");

    const versions = await get("/v1/me/consent-versions", appCookie);
    await post(
      "/v1/me/consents",
      {
        document: "privacy_policy",
        version: String(
          (versions.body as Record<string, string>)?.privacy_policy ?? "",
        ),
      },
      appCookie,
    );
    await post(
      "/v1/me/consents",
      {
        document: "membership_consent",
        version: String(
          (versions.body as Record<string, string>)?.membership_consent ?? "",
        ),
      },
      appCookie,
    );
    const submitted = await post("/v1/applications/me/submit", {}, appCookie);
    expect(submitted.status).toBe(200);
    expect(submitted.body?.status).toBe("submitted");
    const appId = String(submitted.body?.id ?? "");

    const approve = await post(
      `/v1/admin/applications/${appId}/approve`,
      { reason: "ok" },
      cookieAdmin,
      "http://localhost:5174",
    );
    expect(approve.status).toBe(200);
    expect(approve.body?.status).toBe("approved");

    const meAfter = await get("/v1/me", appCookie);
    expect(meAfter.status).toBe(200);
    expect(meAfter.body?.base).toBe("member");
    expect(String(meAfter.body?.membershipNumber ?? "")).toMatch(/^LCC-\d{4,}$/);

    const home = await get("/v1/home", appCookie);
    expect(home.status).toBe(200);
    expect(home.body?.membershipNumber).toBe(meAfter.body?.membershipNumber);

    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    const memb = await client.query(
      `SELECT count(*)::int AS n FROM memberships m
       JOIN users u ON u.id=m.user_id WHERE u.telegram_id=$1`,
      [candTg],
    );
    await client.end();
    expect(memb.rows[0].n).toBe(1);

    const createAfter = await post("/v1/applications", {}, appCookie);
    expect(createAfter.status).toBe(403);
    expect(createAfter.body?.code).toBe("application_forbidden");

    const members = await get(
      "/v1/admin/members",
      cookieAdmin,
      "http://localhost:5174",
    );
    expect(members.status).toBe(200);
    expect(Array.isArray(members.body?.items)).toBe(true);
  }, 90_000);
});
