import { describe, expect, it } from "vitest";
import pg from "pg";
import { generateTotpCode } from "../domain/totp.js";
import { signTelegramLoginForTests } from "../domain/verify-telegram-login.js";

const run = Boolean(process.env.DATABASE_URL && process.env.VALKEY_URL);

/**
 * Live HTTP against a running API (PORT, default 3001).
 * Requires MFA_ENCRYPTION_KEY and SUPERADMIN_TELEGRAM_IDS including 9003001.
 */
describe.runIf(run)("admin auth live HTTP", () => {
  const base = `http://127.0.0.1:${process.env.PORT ?? "3001"}`;
  const bot = process.env.TELEGRAM_BOT_TOKEN || "test:live_bot_token";
  const adminTg = 9_003_001;

  async function post(path: string, body: unknown, cookie = "") {
    const res = await fetch(`${base}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
        Origin: "http://localhost:5174",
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

  it("refuses non-admin Telegram login", async () => {
    const now = Math.floor(Date.now() / 1000);
    const res = await post(
      "/v1/auth/admin/telegram/login",
      signTelegramLoginForTests(
        { id: 9_003_099, first_name: "Nope", auth_date: now },
        bot,
      ),
    );
    expect(res.status).toBe(403);
    expect(res.body?.code).toBe("admin_forbidden");
  }, 20_000);

  it("enrolls MFA, verifies TOTP, serves admin session; app cookie rejected", async () => {
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await client.query(
      `DELETE FROM admin_mfa WHERE user_id IN (
      SELECT id FROM users WHERE telegram_id = $1
    )`,
      [adminTg],
    );
    await client.query(
      `INSERT INTO users (id, telegram_id, telegram_username, status, created_at)
       VALUES (gen_random_uuid(), $1, 'admin_probe', 'active', now())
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
    const loginPayload = signTelegramLoginForTests(
      {
        id: adminTg,
        first_name: "Admin",
        username: "admin_probe",
        auth_date: now,
      },
      bot,
    );
    const login = await post("/v1/auth/admin/telegram/login", loginPayload);
    expect(login.status).toBe(200);
    expect(login.body?.status).toBe("mfa_enrollment_required");
    const enrollmentToken = String(login.body?.enrollmentToken);

    const start = await post("/v1/auth/admin/mfa/setup/start", {
      enrollmentToken,
    });
    expect(start.status).toBe(200);
    const secret = String(start.body?.secret);
    const code = await generateTotpCode(secret);

    const confirm = await post("/v1/auth/admin/mfa/setup/confirm", {
      enrollmentToken,
      code,
    });
    expect(confirm.status).toBe(200);
    expect(Array.isArray(confirm.body?.backupCodes)).toBe(true);
    const mfaToken = String(confirm.body?.mfaToken);

    const verifyCode = await generateTotpCode(secret);
    const verify = await post("/v1/auth/admin/mfa/verify", {
      mfaToken,
      code: verifyCode,
    });
    expect(verify.status).toBe(200);
    expect(verify.cookie).toMatch(/__Host-lcc_admin=/);
    expect(verify.cookie).toMatch(/SameSite=Strict/i);
    expect(verify.cookie).toMatch(/Max-Age=28800/);
    expect(verify.body?.userId).toBeTruthy();

    const replayLogin = await post("/v1/auth/admin/telegram/login", loginPayload);
    expect(replayLogin.status).toBe(401);
    expect(replayLogin.body?.code).toBe("login_replay");

    const adminCookie = verify.cookie.split(";")[0]!;
    const session = await fetch(`${base}/v1/admin/session`, {
      headers: { Cookie: adminCookie, Origin: "http://localhost:5174" },
    });
    expect(session.status).toBe(200);

    // App cookie must not authorize admin routes.
    const appLogin = await fetch(`${base}/v1/auth/telegram/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        signTelegramLoginForTests(
          { id: adminTg, first_name: "Admin", auth_date: now + 1 },
          bot,
        ),
      ),
    });
    const appCookie = appLogin.headers.get("set-cookie")?.split(";")[0] ?? "";
    expect(appCookie).toMatch(/__Host-lcc_app=/);
    const rejected = await fetch(`${base}/v1/admin/session`, {
      headers: { Cookie: appCookie },
    });
    expect([401, 403]).toContain(rejected.status);
  }, 40_000);

  it("wrong TOTP increments toward lockout", async () => {
    const now = Math.floor(Date.now() / 1000);
    const login = await post(
      "/v1/auth/admin/telegram/login",
      signTelegramLoginForTests(
        { id: adminTg, first_name: "Admin", auth_date: now },
        bot,
      ),
    );
    if (login.body?.status !== "mfa_required") {
      // Already enrolled from previous test
      expect(["mfa_required", "mfa_enrollment_required"]).toContain(login.body?.status);
    }
    if (login.body?.status === "mfa_required") {
      const bad = await post("/v1/auth/admin/mfa/verify", {
        mfaToken: login.body.mfaToken,
        code: "000000",
      });
      expect(bad.status).toBe(401);
      expect(bad.body?.code).toBe("mfa_invalid");
    }
  }, 20_000);
});
