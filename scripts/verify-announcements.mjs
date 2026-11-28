/**
 * Local verify for feature 25 / spec 0029.
 * Uses DEV_SESSION_ISSUER against API (default http://127.0.0.1:3001).
 */
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";

const require = createRequire(
  new URL("../apps/server/package.json", import.meta.url).href,
);
const pg = require("pg");

const API = process.env.VERIFY_API ?? "http://127.0.0.1:3001";
const ADMIN_ORIGIN = process.env.ADMIN_ORIGIN ?? "http://localhost:5174";
const APP_ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:5173";
const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://lcc:lcc@localhost:5433/lcc";

function log(label, status, body) {
  console.log(`${label} ${status}`);
  if (body !== undefined)
    console.log(typeof body === "string" ? body : JSON.stringify(body));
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
    setCookie.find((c) => c.startsWith("__Host-lcc_")) ??
    res.headers.get("set-cookie") ??
    "";
  const match = String(raw).match(/__Host-lcc_(?:app|admin)=([^;]+)/);
  if (!match) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`no cookie from login (${res.status}) ${errBody}`);
  }
  const token = decodeURIComponent(match[1]);
  const body = await res.json();
  log(`login ${client} ${telegramId}`, res.status, body);
  const cookieName = client === "admin" ? "__Host-lcc_admin" : "__Host-lcc_app";
  return {
    cookie: `${cookieName}=${encodeURIComponent(token)}`,
    userId: body.userId,
  };
}

async function api(cookie, method, path, opts = {}) {
  const origin = opts.origin ?? ADMIN_ORIGIN;
  const headers = {
    Cookie: cookie,
    Origin: origin,
    ...(opts.body ? { "Content-Type": "application/json" } : {}),
    ...(opts.headers ?? {}),
  };
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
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

async function sleep(ms) {
  await new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();

  // Schema live
  const cols = await client.query(`
    select column_name from information_schema.columns
    where table_name = 'announcements' and column_name in ('unpublished_at','updated_at')
  `);
  assert(cols.rows.length === 2, "announcements unpublished_at/updated_at missing");
  const tmplTable = await client.query(`
    select 1 from information_schema.tables where table_name = 'message_templates'
  `);
  assert(tmplTable.rows[0], "message_templates table missing");
  console.log("schema OK");

  const adminRow = await client.query(
    `select u.id, u.telegram_id
     from users u
     join roles r on r.user_id = u.id
     where r.role in ('admin','superadmin') and r.scope_type = 'global'
     limit 1`,
  );
  assert(adminRow.rows[0], "no global admin user in DB");
  const adminTid = Number(adminRow.rows[0].telegram_id);

  const memberRow = await client.query(
    `select u.id, u.telegram_id
     from users u
     join memberships m on m.user_id = u.id
     where m.status = 'active'
     limit 1`,
  );
  assert(memberRow.rows[0], "no active member in DB");
  const memberTid = Number(memberRow.rows[0].telegram_id);
  const memberUserId = memberRow.rows[0].id;

  const { cookie: adminCookie } = await login(adminTid, "admin");
  const { cookie: memberCookie } = await login(memberTid, "miniapp");

  // AC-1 create draft
  const created = await api(adminCookie, "POST", "/v1/admin/announcements", {
    body: {
      title: "Verify announce " + Date.now(),
      body: "Hello club body for verification script. ".repeat(5),
    },
  });
  log("POST admin announcements", created.status, created.body);
  assert(created.status === 201, `create ${created.status}`);
  assert(created.body.status === "draft", "expected draft");
  const id = created.body.id;

  // Member must not see draft
  const memberListDraft = await api(memberCookie, "GET", "/v1/announcements", {
    origin: APP_ORIGIN,
  });
  log("GET member list (before publish)", memberListDraft.status);
  assert(memberListDraft.status === 200, "member list");
  assert(
    !memberListDraft.body.items.some((i) => i.id === id),
    "draft leaked to member list",
  );

  // Publish with notify
  const published = await api(
    adminCookie,
    "POST",
    `/v1/admin/announcements/${id}/publish`,
    { body: { notify: true } },
  );
  log("POST publish", published.status, published.body);
  assert(published.status === 200, `publish ${published.status}`);
  assert(published.body.status === "published", "expected published");

  const outbox = await client.query(
    `select id, topic, payload from outbox_messages
     where topic = 'announcement.published'
       and payload->>'announcementId' = $1
     order by created_at desc limit 1`,
    [id],
  );
  assert(outbox.rows[0], "outbox announcement.published missing");
  console.log("outbox", outbox.rows[0].id);

  // Home shows item
  const home = await api(memberCookie, "GET", "/v1/home", {
    origin: APP_ORIGIN,
  });
  log("GET home", home.status);
  assert(home.status === 200, `home ${home.status}`);
  assert(Array.isArray(home.body.sections.announcements), "home announcements array");
  assert(
    home.body.sections.announcements.some((a) => a.id === id),
    "published not on home",
  );
  assert(home.body.sections.announcements.length <= 3, "home announcements > 3");

  const memberGet = await api(memberCookie, "GET", `/v1/announcements/${id}`, {
    origin: APP_ORIGIN,
  });
  log("GET member detail", memberGet.status);
  assert(memberGet.status === 200, "member detail");
  assert(memberGet.cache === "no-store", `cache ${memberGet.cache}`);

  // AC-4 templates list + patch
  const templates = await api(adminCookie, "GET", "/v1/admin/message-templates");
  log("GET templates", templates.status);
  assert(templates.status === 200, "templates list");
  assert(
    templates.body.items.some((t) => t.key === "club.announcement"),
    "club.announcement missing",
  );

  const patchTpl = await api(
    adminCookie,
    "PATCH",
    "/v1/admin/message-templates/club.announcement",
    { body: { body: "{{title}}\n\n{{body}}\n(verify)" } },
  );
  log("PATCH template", patchTpl.status);
  assert(patchTpl.status === 200, `patch template ${patchTpl.status}`);

  // AC-5 broadcast validation + preview + idempotency
  const preview = await api(adminCookie, "GET", "/v1/admin/broadcasts/preview");
  log("GET broadcast preview", preview.status, preview.body);
  assert(preview.status === 200, "preview");
  assert(typeof preview.body.recipientEstimate === "number", "estimate");

  const badBroadcast = await api(adminCookie, "POST", "/v1/admin/broadcasts", {
    body: { note: "x", title: "t", body: "b" },
    headers: { "Idempotency-Key": randomUUID() },
  });
  log("POST broadcast no reason", badBroadcast.status);
  assert(
    badBroadcast.status === 400 || badBroadcast.status === 422,
    "expected 422/400",
  );

  const idem = randomUUID();
  const blastBody = {
    reason: "club_notice",
    note: "verify script",
    title: "Broadcast verify",
    body: "Broadcast body " + Date.now(),
  };
  const blast1 = await api(adminCookie, "POST", "/v1/admin/broadcasts", {
    body: blastBody,
    headers: { "Idempotency-Key": idem },
  });
  log("POST broadcast", blast1.status, blast1.body);
  assert(blast1.status === 200, `broadcast ${blast1.status}`);
  assert(blast1.body.id, "broadcast id");

  const blast2 = await api(adminCookie, "POST", "/v1/admin/broadcasts", {
    body: blastBody,
    headers: { "Idempotency-Key": idem },
  });
  log("POST broadcast replay", blast2.status, blast2.body);
  assert(blast2.status === 200, "replay status");
  assert(blast2.body.id === blast1.body.id, "replay id mismatch");

  // Wait for outbox drain (local ROLE=api drains)
  let notified = false;
  for (let i = 0; i < 20; i++) {
    const n = await client.query(
      `select count(*)::int as n from notifications
       where user_id = $1 and template = 'club.announcement'
         and payload->>'announcementId' = $2`,
      [memberUserId, id],
    );
    if (n.rows[0].n > 0) {
      notified = true;
      console.log("fan-out notifications", n.rows[0].n);
      break;
    }
    await sleep(1000);
  }
  assert(notified, "no in_app/bot notification after publish fan-out");

  // Unpublish → gone from home / 404 detail
  const unpub = await api(
    adminCookie,
    "POST",
    `/v1/admin/announcements/${id}/unpublish`,
  );
  log("POST unpublish", unpub.status, unpub.body);
  assert(unpub.status === 200, "unpublish");
  assert(unpub.body.status === "unpublished", "expected unpublished");

  const home2 = await api(memberCookie, "GET", "/v1/home", {
    origin: APP_ORIGIN,
  });
  assert(
    !home2.body.sections.announcements.some((a) => a.id === id),
    "unpublished still on home",
  );
  const gone = await api(memberCookie, "GET", `/v1/announcements/${id}`, {
    origin: APP_ORIGIN,
  });
  log("GET unpublished detail", gone.status);
  assert(gone.status === 404, "expected 404 after unpublish");

  // Re-publish default notify=false → no new outbox with new publishedAt key after silent republish
  const beforeOutbox = await client.query(
    `select count(*)::int as n from outbox_messages where topic = 'announcement.published' and payload->>'announcementId' = $1`,
    [id],
  );
  const republish = await api(
    adminCookie,
    "POST",
    `/v1/admin/announcements/${id}/publish`,
    { body: {} },
  );
  log("POST republish default", republish.status, republish.body);
  assert(republish.status === 200, "republish");
  const afterOutbox = await client.query(
    `select count(*)::int as n from outbox_messages where topic = 'announcement.published' and payload->>'announcementId' = $1`,
    [id],
  );
  assert(
    afterOutbox.rows[0].n === beforeOutbox.rows[0].n,
    `silent republish created outbox ${beforeOutbox.rows[0].n} → ${afterOutbox.rows[0].n}`,
  );

  await client.end();
  console.log("VERIFY PASS spec 0029");
}

main().catch((err) => {
  console.error("VERIFY FAIL", err);
  process.exit(1);
});
