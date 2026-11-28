/**
 * Local verify for feature 24 / spec 0028.
 * Uses DEV_SESSION_ISSUER against API (default http://127.0.0.1:3001).
 */
import { createRequire } from "node:module";
const require = createRequire(
  new URL("../apps/server/package.json", import.meta.url).href,
);
const pg = require("pg");

const API = process.env.VERIFY_API ?? "http://127.0.0.1:3001";
const ADMIN_ORIGIN = process.env.ADMIN_ORIGIN ?? "http://localhost:5174";
const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://lcc:lcc@localhost:5433/lcc";

function log(label, status, body) {
  console.log(`${label} ${status}`);
  if (body !== undefined) console.log(body);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function login(telegramId, client) {
  const res = await fetch(`${API}/v1/dev/sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ telegramId, client }),
  });
  const setCookie = res.headers.getSetCookie?.() ?? [];
  const raw =
    setCookie.find((c) => c.startsWith("__Host-lcc_app=")) ??
    res.headers.get("set-cookie") ??
    "";
  const match = String(raw).match(/__Host-lcc_app=([^;]+)/);
  if (!match) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`no cookie from login (${res.status}) ${errBody}`);
  }
  const token = decodeURIComponent(match[1]);
  const body = await res.json();
  log(`login ${client} ${telegramId}`, res.status, JSON.stringify(body));
  const cookieName = client === "admin" ? "__Host-lcc_admin" : "__Host-lcc_app";
  return {
    cookie: `${cookieName}=${encodeURIComponent(token)}`,
    userId: body.userId,
  };
}

async function api(cookie, method, path) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Cookie: cookie,
      Origin: ADMIN_ORIGIN,
    },
  });
  const cache = res.headers.get("cache-control");
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  return { status: res.status, body: parsed, cache };
}

async function main() {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();

  await client.query(`update business_rules set code = 'BR18' where code = 'BR18_OFF'`);
  const br18 = await client.query(
    `select value from business_rules where code = 'BR18'`,
  );
  assert(br18.rows[0], "BR18 missing in business_rules");
  console.log("BR18", JSON.stringify(br18.rows[0].value));

  const adminRow = await client.query(
    `select u.id, u.telegram_id
     from users u
     join roles r on r.user_id = u.id
     where r.role in ('admin','superadmin') and r.scope_type = 'global'
     limit 1`,
  );
  assert(adminRow.rows[0], "no global admin user in DB");
  const adminTid = Number(adminRow.rows[0].telegram_id);
  console.log("admin telegram_id", adminTid);

  const { cookie: adminCookie } = await login(adminTid, "admin");
  const dash = await api(adminCookie, "GET", "/v1/admin/dashboard");
  log("GET /v1/admin/dashboard", dash.status, JSON.stringify(dash.body));
  assert(dash.status === 200, `admin dashboard ${dash.status}`);
  assert(dash.cache === "no-store", `Cache-Control ${dash.cache}`);
  assert(dash.body.kpis != null, "admin kpis expected");
  assert(typeof dash.body.kpis.activeMembers === "number", "activeMembers missing");
  assert(typeof dash.body.actionQueueSize === "number", "actionQueueSize missing");
  assert(Array.isArray(dash.body.actions), "actions missing");
  assert(Array.isArray(dash.body.upcomingEvents), "upcomingEvents missing");

  const counts = await client.query(`
    select
      (select count(*)::int from memberships where status = 'active') as active_members,
      (select count(*)::int from applications where status in ('submitted','needs_info')) as in_review
  `);
  assert(
    dash.body.kpis.activeMembers === counts.rows[0].active_members,
    `activeMembers mismatch ${dash.body.kpis.activeMembers} vs ${counts.rows[0].active_members}`,
  );
  assert(
    dash.body.kpis.applicationsInReview === counts.rows[0].in_review,
    `applicationsInReview mismatch`,
  );

  const org = await client.query(
    `select u.telegram_id, u.id as user_id, r.scope_id
     from roles r
     join users u on u.id = r.user_id
     join memberships m on m.user_id = u.id and m.status = 'active'
     where r.role = 'organizer' and r.scope_type = 'event' and r.scope_id is not null
     and not exists (
       select 1 from roles r2
       where r2.user_id = r.user_id and r2.scope_type = 'global'
         and r2.role in ('admin','superadmin')
     )
     limit 1`,
  );

  if (org.rows[0]) {
    const orgTid = Number(org.rows[0].telegram_id);
    const { cookie: orgCookie } = await login(orgTid, "admin");
    const orgDash = await api(orgCookie, "GET", "/v1/admin/dashboard");
    log("organizer dashboard", orgDash.status, JSON.stringify(orgDash.body));
    assert(orgDash.status === 200, `organizer dashboard ${orgDash.status}`);
    assert(orgDash.body.kpis === null, "organizer must have kpis null");
    assert(
      !orgDash.body.actions.some(
        (a) => a.kind === "application_stale" || a.kind === "lead_new",
      ),
      "organizer must not see applications/leads actions",
    );
    const logout = await fetch(`${API}/v1/auth/admin/logout`, {
      method: "POST",
      headers: { Cookie: orgCookie, Origin: ADMIN_ORIGIN },
    });
    log("organizer logout", logout.status);
    assert(logout.status === 204, `organizer logout ${logout.status}`);
  } else {
    console.log("SKIP organizer AC-4 (no active-member organizer-only user)");
  }

  // force 503: temporarily rename BR18
  await client.query(`update business_rules set code = 'BR18_OFF' where code = 'BR18'`);
  try {
    const fail = await api(adminCookie, "GET", "/v1/admin/dashboard");
    log("dashboard without BR18", fail.status, JSON.stringify(fail.body));
    assert(fail.status === 503, `expected 503 got ${fail.status}`);
    assert(
      fail.body?.code === "dashboard_unavailable",
      `expected dashboard_unavailable got ${JSON.stringify(fail.body)}`,
    );
  } finally {
    await client.query(
      `update business_rules set code = 'BR18' where code = 'BR18_OFF'`,
    );
  }

  const session = await api(adminCookie, "GET", "/v1/admin/session");
  log("session after 503", session.status, JSON.stringify(session.body));
  assert(session.status === 200, "session should survive 503");

  await client.end();
  console.log("OK verify-admin-dashboard");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
