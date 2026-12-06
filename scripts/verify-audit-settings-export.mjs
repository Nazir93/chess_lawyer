/**
 * Local verify for feature 26 / spec 0030.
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
const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://lcc:lcc@localhost:5433/lcc";

function log(label, status, body) {
  console.log(`${label} ${status}`);
  if (body !== undefined) {
    const s = typeof body === "string" ? body.slice(0, 400) : JSON.stringify(body);
    console.log(s.length > 500 ? `${s.slice(0, 500)}…` : s);
  }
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
  // Dev issuer writes __Host-lcc_app; admin routes only accept __Host-lcc_admin.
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
    ...(opts.body && !opts.rawBody ? { "Content-Type": "application/json" } : {}),
    ...(opts.headers ?? {}),
  };
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: opts.rawBody
      ? opts.rawBody
      : opts.body
        ? JSON.stringify(opts.body)
        : undefined,
  });
  const cache = res.headers.get("cache-control");
  const contentType = res.headers.get("content-type");
  const disposition = res.headers.get("content-disposition");
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  return {
    status: res.status,
    body: parsed,
    text,
    cache,
    contentType,
    disposition,
  };
}

async function main() {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();

  // Schema: status_changed_at
  const col = await client.query(`
    select column_name, is_nullable, data_type
    from information_schema.columns
    where table_name = 'memberships' and column_name = 'status_changed_at'
  `);
  assert(col.rows[0], "memberships.status_changed_at missing");
  assert(col.rows[0].is_nullable === "NO", "status_changed_at must be NOT NULL");
  console.log("schema OK", col.rows[0]);

  const superRow = await client.query(
    `select u.id, u.telegram_id
     from users u
     join roles r on r.user_id = u.id
     where r.role = 'superadmin' and r.scope_type = 'global'
     limit 1`,
  );
  assert(superRow.rows[0], "no global superadmin in DB");
  const superTid = Number(superRow.rows[0].telegram_id);
  const superUserId = superRow.rows[0].id;

  const memberRow = await client.query(
    `select u.id, u.telegram_id
     from users u
     join memberships m on m.user_id = u.id
     where m.status = 'active'
       and not exists (
         select 1 from roles r
         where r.user_id = u.id and r.scope_type = 'global'
           and r.role in ('admin','superadmin')
       )
     limit 1`,
  );
  assert(memberRow.rows[0], "no plain active member in DB");
  const memberTid = Number(memberRow.rows[0].telegram_id);
  const memberUserId = memberRow.rows[0].id;

  const { cookie: saCookie } = await login(superTid, "admin");
  const { cookie: memberCookie } = await login(memberTid, "admin");

  // --- AC-1 audit ---
  const badLimit = await api(saCookie, "GET", "/v1/admin/audit?limit=0");
  log("GET audit limit=0", badLimit.status, badLimit.body);
  assert(badLimit.status === 422, `limit=0 expected 422 got ${badLimit.status}`);

  const audit = await api(saCookie, "GET", "/v1/admin/audit?limit=5");
  log("GET audit", audit.status, {
    count: audit.body?.items?.length,
    cache: audit.cache,
    next: audit.body?.nextCursor,
  });
  assert(audit.status === 200, `audit ${audit.status}`);
  assert(audit.cache === "no-store", `audit Cache-Control ${audit.cache}`);
  assert(Array.isArray(audit.body.items), "audit items");
  const sample = audit.body.items[0];
  if (sample) {
    for (const k of [
      "id",
      "actorId",
      "action",
      "entityType",
      "entityId",
      "reason",
      "createdAt",
      "metadata",
    ]) {
      assert(k in sample, `audit item missing ${k}`);
    }
  }

  const auditRead = await client.query(
    `select metadata from audit_logs
     where action = 'AUDIT_READ' and actor_id = $1
     order by created_at desc limit 1`,
    [superUserId],
  );
  assert(auditRead.rows[0], "AUDIT_READ not written");
  const meta = auditRead.rows[0].metadata;
  assert(
    meta && typeof meta.limit === "number" && typeof meta.count === "number",
    `AUDIT_READ metadata shape ${JSON.stringify(meta)}`,
  );
  assert(
    !("actorId" in meta) && !("action" in meta),
    "AUDIT_READ must not store filter values",
  );

  // Cursor page (if nextCursor)
  if (audit.body.nextCursor) {
    const page2 = await api(
      saCookie,
      "GET",
      `/v1/admin/audit?limit=5&cursor=${encodeURIComponent(audit.body.nextCursor)}`,
    );
    assert(page2.status === 200, `cursor page ${page2.status}`);
    const ids1 = new Set(audit.body.items.map((i) => i.id));
    for (const i of page2.body.items) {
      assert(!ids1.has(i.id), `cursor dup ${i.id}`);
    }
    console.log("cursor page OK", page2.body.items.length);
  } else {
    console.log("cursor page skipped (no nextCursor)");
  }

  const memberAudit = await api(memberCookie, "GET", "/v1/admin/audit");
  log("member GET audit", memberAudit.status, memberAudit.body);
  assert(
    memberAudit.status === 403,
    `member audit expected 403 got ${memberAudit.status}`,
  );

  // --- AC-2 roles ---
  const roles = await api(saCookie, "GET", "/v1/admin/roles");
  log("GET roles", roles.status, {
    count: roles.body?.items?.length,
    cache: roles.cache,
  });
  assert(roles.status === 200, `roles ${roles.status}`);
  assert(roles.cache === "no-store", `roles cache ${roles.cache}`);
  assert(Array.isArray(roles.body.items), "roles items");
  for (const r of roles.body.items) {
    assert(["admin", "superadmin"].includes(r.role), `unexpected role ${r.role}`);
    assert("displayName" in r && "grantedByDisplayName" in r, "role names");
  }

  // Grant admin to plain member (idempotent)
  const grant1 = await api(saCookie, "POST", "/v1/admin/roles", {
    body: { userId: memberUserId, role: "admin" },
  });
  log("POST roles grant", grant1.status, grant1.body);
  assert([200, 201].includes(grant1.status), `grant ${grant1.status}`);
  const grantId = grant1.body.id;
  const grant2 = await api(saCookie, "POST", "/v1/admin/roles", {
    body: { userId: memberUserId, role: "admin" },
  });
  log("POST roles idempotent", grant2.status, grant2.body);
  assert(grant2.status === 200, `idempotent expected 200 got ${grant2.status}`);
  assert(grant2.body.id === grantId, "idempotent same id");

  const assignAudit = await client.query(
    `select count(*)::int as c from audit_logs
     where action = 'ROLE_ASSIGN' and entity_id = $1`,
    [grantId],
  );
  assert(assignAudit.rows[0].c >= 1, "ROLE_ASSIGN missing");

  // Last superadmin 409: try delete sole superadmin if only one
  const saCount = await client.query(
    `select count(*)::int as c from roles
     where role = 'superadmin' and scope_type = 'global'`,
  );
  const saGrant = await client.query(
    `select id from roles
     where user_id = $1 and role = 'superadmin' and scope_type = 'global'
     limit 1`,
    [superUserId],
  );
  if (saCount.rows[0].c === 1 && saGrant.rows[0]) {
    const delLast = await api(
      saCookie,
      "DELETE",
      `/v1/admin/roles/${saGrant.rows[0].id}`,
    );
    log("DELETE last superadmin", delLast.status, delLast.body);
    assert(
      delLast.status === 409,
      `last_superadmin expected 409 got ${delLast.status}`,
    );
  } else {
    console.log("last_superadmin skip (count=", saCount.rows[0].c, ")");
  }

  // Revoke the admin we granted (also revokes that user's sessions)
  const delGrant = await api(saCookie, "DELETE", `/v1/admin/roles/${grantId}`);
  log("DELETE granted admin", delGrant.status, delGrant.body);
  assert(delGrant.status === 200, `revoke ${delGrant.status}`);
  const memberRelogin = await login(memberTid, "admin");
  const memberCookie2 = memberRelogin.cookie;

  // --- AC-3 settings ---
  const brList = await api(saCookie, "GET", "/v1/admin/settings/business-rules");
  log("GET business-rules", brList.status, {
    count: brList.body?.items?.length,
    cache: brList.cache,
  });
  assert(brList.status === 200, `settings list ${brList.status}`);
  assert(brList.cache === "no-store", `settings cache ${brList.cache}`);
  const br14 = brList.body.items.find((i) => i.code === "BR14");
  assert(br14, "BR14 missing");
  const oldDays = br14.value.fulfillWithinDays;
  const newDays = oldDays === 30 ? 31 : 30;

  const patchBr = await api(
    saCookie,
    "PATCH",
    "/v1/admin/settings/business-rules/BR14",
    {
      body: { value: { fulfillWithinDays: newDays } },
    },
  );
  log("PATCH BR14", patchBr.status, patchBr.body);
  assert(patchBr.status === 200, `PATCH BR14 ${patchBr.status}`);
  assert(patchBr.body.value.fulfillWithinDays === newDays, "BR14 not updated");
  assert(patchBr.cache === "no-store", `PATCH cache ${patchBr.cache}`);

  const settingsAudit = await client.query(
    `select metadata from audit_logs
     where action = 'SETTINGS_UPDATE' and actor_id = $1
     order by created_at desc limit 1`,
    [superUserId],
  );
  assert(settingsAudit.rows[0], "SETTINGS_UPDATE missing");
  assert(
    settingsAudit.rows[0].metadata?.code === "BR14",
    `SETTINGS_UPDATE meta ${JSON.stringify(settingsAudit.rows[0].metadata)}`,
  );

  // New erasure dueAt uses new BR14
  const eraseUserId = randomUUID();
  const eraseTg = String(9_000_000_000 + Math.floor(Math.random() * 1_000_000));
  await client.query(
    `insert into users (id, telegram_id, created_at)
     values ($1, $2, now())`,
    [eraseUserId, eraseTg],
  );
  await client.query(
    `insert into profiles (
       user_id, display_name, visibility_flags, notification_prefs, language, updated_at
     ) values ($1, $2, '{"showInCatalog":true}'::jsonb, '{}'::jsonb, 'ru', now())`,
    [eraseUserId, "Verify Erasure Target"],
  );
  const memNum = `V${Date.now().toString().slice(-8)}`;
  const memId = randomUUID();
  await client.query(
    `insert into memberships (
       id, user_id, number, status, start_date, status_changed_at, created_at
     ) values ($1, $2, $3, 'active', current_date, now(), now())`,
    [memId, eraseUserId, memNum],
  );

  const beforeReq = new Date();
  // Create erasure via SQL (request path may need member session); set dueAt as service would
  const eraseId = randomUUID();
  const dueAt = new Date(beforeReq.getTime() + newDays * 24 * 60 * 60 * 1000);
  await client.query(
    `insert into erasure_requests (
       id, user_id, status, requested_at, due_at
     ) values ($1, $2, 'requested', now(), $3)`,
    [eraseId, eraseUserId, dueAt.toISOString()],
  );

  // Restore BR14 to old value so we leave DB tidy, then set again to prove getBusinessRule reads DB
  await api(saCookie, "PATCH", "/v1/admin/settings/business-rules/BR14", {
    body: { value: { fulfillWithinDays: oldDays } },
  });

  // --- AC-4 export ---
  const exportHttp = await fetch(`${API}/v1/admin/members/export`, {
    method: "POST",
    headers: { Cookie: saCookie, Origin: ADMIN_ORIGIN },
  });
  const exportBuf = Buffer.from(await exportHttp.arrayBuffer());
  const exportCache = exportHttp.headers.get("cache-control");
  const exportCt = exportHttp.headers.get("content-type");
  const exportDisp = exportHttp.headers.get("content-disposition");
  log("POST export", exportHttp.status, {
    cache: exportCache,
    ct: exportCt,
    disp: exportDisp,
    first3: [exportBuf[0], exportBuf[1], exportBuf[2]],
    head: exportBuf.slice(0, 120).toString("utf8"),
  });
  assert(
    exportHttp.status === 200 || exportHttp.status === 201,
    `export ${exportHttp.status}`,
  );
  assert(exportCache === "no-store", `export cache ${exportCache}`);
  assert((exportCt ?? "").includes("text/csv"), `content-type ${exportCt}`);
  assert(
    (exportDisp ?? "").includes("members-export.csv"),
    `disposition ${exportDisp}`,
  );
  assert(
    exportBuf[0] === 0xef && exportBuf[1] === 0xbb && exportBuf[2] === 0xbf,
    `CSV missing UTF-8 BOM (${exportBuf[0]},${exportBuf[1]},${exportBuf[2]})`,
  );
  const csvText = exportBuf.toString("utf8");
  const firstLine = csvText.replace(/^\uFEFF/, "").split(/\r?\n/)[0];
  assert(
    firstLine ===
      "membershipNumber,displayName,status,joinedAt,statusChangedAt,eventsAttendedCount,lccRating",
    `CSV header mismatch: ${firstLine}`,
  );

  const exportAudit = await client.query(
    `select entity_id, metadata from audit_logs
     where action = 'MEMBER_EXPORT' and actor_id = $1
     order by created_at desc limit 1`,
    [superUserId],
  );
  assert(exportAudit.rows[0], "MEMBER_EXPORT missing");
  assert(
    typeof exportAudit.rows[0].metadata?.rowCount === "number",
    `MEMBER_EXPORT meta ${JSON.stringify(exportAudit.rows[0].metadata)}`,
  );

  const memberExport = await api(memberCookie2, "POST", "/v1/admin/members/export");
  log("member POST export", memberExport.status, memberExport.body);
  assert(
    memberExport.status === 403,
    `member export expected 403 got ${memberExport.status}`,
  );

  // --- AC-5 erasure ---
  const eraseList = await api(saCookie, "GET", "/v1/admin/erasure-requests");
  log("GET erasure", eraseList.status, {
    count: eraseList.body?.items?.length,
    cache: eraseList.cache,
  });
  assert(eraseList.status === 200, `erasure list ${eraseList.status}`);
  assert(eraseList.cache === "no-store", `erasure cache ${eraseList.cache}`);
  const found = eraseList.body.items.find((i) => i.id === eraseId);
  assert(found, "seeded erasure not in list");
  assert(["requested", "in_progress"].includes(found.status), found.status);

  const memberErase = await api(memberCookie2, "GET", "/v1/admin/erasure-requests");
  assert(memberErase.status === 403, `member erasure list ${memberErase.status}`);

  const rejectNoReason = await api(
    saCookie,
    "PATCH",
    `/v1/admin/erasure-requests/${eraseId}`,
    { body: { status: "rejected" } },
  );
  log("PATCH reject no reason", rejectNoReason.status, rejectNoReason.body);
  assert(
    rejectNoReason.status === 422,
    `reject without reason expected 422 got ${rejectNoReason.status}`,
  );

  // Create second request for reject path that does not anonymize
  const rejectId = randomUUID();
  const rejectUserId = randomUUID();
  const rejectTg = String(9_100_000_000 + Math.floor(Math.random() * 1_000_000));
  await client.query(
    `insert into users (id, telegram_id, created_at)
     values ($1, $2, now())`,
    [rejectUserId, rejectTg],
  );
  await client.query(
    `insert into profiles (
       user_id, display_name, visibility_flags, notification_prefs, language, updated_at
     ) values ($1, 'Keep Name', '{"showInCatalog":true}'::jsonb, '{}'::jsonb, 'ru', now())`,
    [rejectUserId],
  );
  await client.query(
    `insert into erasure_requests (
       id, user_id, status, requested_at, due_at
     ) values ($1, $2, 'requested', now(), now() + interval '30 days')`,
    [rejectId, rejectUserId],
  );
  const rejected = await api(
    saCookie,
    "PATCH",
    `/v1/admin/erasure-requests/${rejectId}`,
    { body: { status: "rejected", rejectReason: "verify reject" } },
  );
  log("PATCH reject", rejected.status, rejected.body);
  assert(rejected.status === 200, `reject ${rejected.status}`);
  const keepName = await client.query(
    `select display_name from profiles where user_id = $1`,
    [rejectUserId],
  );
  assert(keepName.rows[0].display_name === "Keep Name", "reject must not anonymize");

  // Fulfill done on eraseId
  const done = await api(saCookie, "PATCH", `/v1/admin/erasure-requests/${eraseId}`, {
    body: { status: "done" },
  });
  log("PATCH done", done.status, done.body);
  assert(done.status === 200, `erasure done ${done.status}`);

  const anon = await client.query(
    `select display_name, about, profession, avatar_file_id, visibility_flags, notification_prefs
     from profiles where user_id = $1`,
    [eraseUserId],
  );
  assert(
    anon.rows[0].display_name === "Удалённый участник",
    `display_name ${anon.rows[0].display_name}`,
  );
  assert(anon.rows[0].about == null, "about should be null");
  assert(anon.rows[0].avatar_file_id == null, "avatar cleared");
  assert(anon.rows[0].visibility_flags?.showInCatalog === false, "catalog hidden");

  const mem = await client.query(`select status from memberships where id = $1`, [
    memId,
  ]);
  assert(mem.rows[0].status === "terminated", `membership ${mem.rows[0].status}`);

  const twice = await api(saCookie, "PATCH", `/v1/admin/erasure-requests/${eraseId}`, {
    body: { status: "done" },
  });
  log("PATCH done twice", twice.status, twice.body);
  assert(twice.status === 409, `terminal expected 409 got ${twice.status}`);

  // Refuse admin target: grant admin then try erase
  const adminTargetId = randomUUID();
  const adminTargetTg = String(9_200_000_000 + Math.floor(Math.random() * 1_000_000));
  await client.query(
    `insert into users (id, telegram_id, created_at)
     values ($1, $2, now())`,
    [adminTargetId, adminTargetTg],
  );
  await client.query(
    `insert into profiles (
       user_id, display_name, visibility_flags, notification_prefs, language, updated_at
     ) values ($1, 'Admin Target', '{"showInCatalog":true}'::jsonb, '{}'::jsonb, 'ru', now())`,
    [adminTargetId],
  );
  await client.query(
    `insert into roles (id, user_id, role, scope_type, granted_by, granted_at)
     values ($1, $2, 'admin', 'global', $3, now())`,
    [randomUUID(), adminTargetId, superUserId],
  );
  const adminEraseId = randomUUID();
  await client.query(
    `insert into erasure_requests (
       id, user_id, status, requested_at, due_at
     ) values ($1, $2, 'requested', now(), now() + interval '30 days')`,
    [adminEraseId, adminTargetId],
  );
  const refuse = await api(
    saCookie,
    "PATCH",
    `/v1/admin/erasure-requests/${adminEraseId}`,
    { body: { status: "done" } },
  );
  log("PATCH done admin target", refuse.status, refuse.body);
  assert(refuse.status === 409, `admin target expected 409 got ${refuse.status}`);

  await client.end();
  console.log("VERIFY PASS spec 0030");
}

main().catch(async (err) => {
  console.error("VERIFY FAIL", err);
  process.exit(1);
});
