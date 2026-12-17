/**
 * Local verify for feature 81 / spec 0080.
 * DEV_SESSION_ISSUER against local API only (default http://127.0.0.1:3000).
 */
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";

const require = createRequire(
  new URL("../apps/server/package.json", import.meta.url).href,
);
const pg = require("pg");

const API = process.env.VERIFY_API ?? "http://127.0.0.1:3000";
const ADMIN_ORIGIN = process.env.ADMIN_ORIGIN ?? "http://127.0.0.1:5174";
const APP_ORIGIN = process.env.APP_ORIGIN ?? "http://127.0.0.1:5173";
const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://lcc:lcc@localhost:5433/lcc";
const SUPERADMIN_TG = Number(
  process.env.SUPERADMIN_TELEGRAM_IDS?.split(",")[0] ?? "9000000001",
);

function log(label, status, body) {
  console.log(`${label} ${status}`);
  if (body !== undefined)
    console.log(typeof body === "string" ? body : JSON.stringify(body));
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function assertLocalOnly() {
  const apiHost = new URL(API).hostname;
  const dbHost = new URL(DATABASE_URL.replace(/^postgresql:/, "http:")).hostname;
  const localHosts = new Set(["127.0.0.1", "localhost"]);
  assert(
    localHosts.has(apiHost) && localHosts.has(dbHost),
    `refuse non-local VERIFY_API/DATABASE_URL (api=${apiHost}, db=${dbHost})`,
  );
}

async function login(telegramId, client) {
  const res = await fetch(`${API}/v1/dev/sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ telegramId, client }),
  });
  const setCookie = res.headers.getSetCookie?.() ?? [];
  const raw =
    setCookie.find(
      (c) =>
        c.startsWith("__Host-lcc_") ||
        c.startsWith("lcc_admin=") ||
        c.startsWith("lcc_app="),
    ) ??
    res.headers.get("set-cookie") ??
    "";
  const match = String(raw).match(/(?:__Host-)?lcc_(?:app|admin)=([^;]+)/);
  if (!match) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`no cookie from login (${res.status}) ${errBody}`);
  }
  const token = decodeURIComponent(match[1]);
  const body = await res.json();
  log(`login ${client} ${telegramId}`, res.status, body);
  const isAdmin = client === "admin";
  const cookieName = String(raw).includes("__Host-")
    ? isAdmin
      ? "__Host-lcc_admin"
      : "__Host-lcc_app"
    : isAdmin
      ? "lcc_admin"
      : "lcc_app";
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
  };
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  return { status: res.status, body: parsed };
}

/** 1x1 PNG */
const TINY_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

async function main() {
  assertLocalOnly();

  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();

  const cols = await client.query(`
    SELECT c.table_name, c.column_name, c.is_nullable, rc.delete_rule
    FROM information_schema.columns c
    JOIN information_schema.key_column_usage kcu
      ON kcu.table_name = c.table_name
     AND kcu.column_name = c.column_name
     AND kcu.table_schema = 'public'
    JOIN information_schema.referential_constraints rc
      ON rc.constraint_name = kcu.constraint_name
     AND rc.constraint_schema = 'public'
    WHERE (c.table_name = 'events' AND c.column_name = 'cover_file_id')
       OR (c.table_name = 'announcements' AND c.column_name = 'image_file_id')
    ORDER BY c.table_name
  `);
  assert(cols.rows.length === 2, "AC-1 columns/FK missing");
  for (const row of cols.rows) {
    assert(
      row.is_nullable === "YES",
      `${row.table_name}.${row.column_name} not nullable`,
    );
    assert(
      String(row.delete_rule).toUpperCase() === "SET NULL",
      `${row.table_name}.${row.column_name} delete_rule=${row.delete_rule}`,
    );
  }
  console.log("AC-1 schema ok", cols.rows);

  const created = { eventId: null, announcementId: null, fileIds: [] };

  try {
    const admin = await login(SUPERADMIN_TG, "admin");

    const venues = await api(admin.cookie, "GET", "/v1/admin/venues");
    assert(venues.status === 200, `venues ${venues.status}`);
    const venueList = venues.body.items ?? venues.body ?? [];
    const venue = venueList.find((v) => !v.archivedAt) ?? null;
    assert(venue?.id, "need at least one non-archived venue");
    const venueCover = venue.coverFileId ?? null;

    const upload = await api(admin.cookie, "POST", "/v1/files", {
      body: {
        kind: "venue",
        mime: "image/png",
        contentBase64: TINY_PNG_B64,
      },
    });
    log("upload cover", upload.status, upload.body);
    assert(upload.status === 201 || upload.status === 200, "upload failed");
    const eventCoverId = upload.body.id;
    assert(eventCoverId, "upload id missing");
    created.fileIds.push(eventCoverId);

    const start = new Date(Date.now() + 7 * 24 * 3600 * 1000);
    start.setMinutes(0, 0, 0);
    const create = await api(admin.cookie, "POST", "/v1/admin/events", {
      body: {
        type: "club_night",
        venueId: venue.id,
        startAt: start.toISOString(),
        coverFileId: eventCoverId,
        privacyPolicyAck: true,
      },
    });
    log("create event with cover", create.status, {
      id: create.body.id,
      coverFileId: create.body.coverFileId,
    });
    assert(create.status === 201 || create.status === 200, "create event failed");
    created.eventId = create.body.id;
    assert(
      create.body.coverFileId === eventCoverId,
      `AC-2/4 expected event cover ${eventCoverId}, got ${create.body.coverFileId}`,
    );

    const badId = randomUUID();
    const badPatch = await api(
      admin.cookie,
      "PATCH",
      `/v1/admin/events/${create.body.id}`,
      { body: { coverFileId: badId } },
    );
    log("bad cover patch", badPatch.status, badPatch.body);
    assert(badPatch.status === 422, `AC-6 expected 422, got ${badPatch.status}`);
    assert(
      JSON.stringify(badPatch.body).includes("file_invalid_cover"),
      "AC-6 code file_invalid_cover",
    );

    const clear = await api(
      admin.cookie,
      "PATCH",
      `/v1/admin/events/${create.body.id}`,
      {
        body: { coverFileId: null },
      },
    );
    log("clear event cover", clear.status, { coverFileId: clear.body.coverFileId });
    assert(clear.status === 200, "clear failed");
    if (venueCover) {
      assert(
        clear.body.coverFileId === venueCover,
        `AC-4 coalesce expected venue ${venueCover}, got ${clear.body.coverFileId}`,
      );
    } else {
      assert(clear.body.coverFileId == null, "AC-4 expected null when no venue cover");
    }

    const adminGet = await api(
      admin.cookie,
      "GET",
      `/v1/admin/events/${create.body.id}`,
    );
    assert(adminGet.status === 200, `admin get ${adminGet.status}`);
    assert(
      adminGet.body.coverFileId === clear.body.coverFileId,
      "AC-4 admin detail coalesce mismatch",
    );

    const imgUpload = await api(admin.cookie, "POST", "/v1/files", {
      body: {
        kind: "venue",
        mime: "image/png",
        contentBase64: TINY_PNG_B64,
      },
    });
    assert(
      imgUpload.status === 201 || imgUpload.status === 200,
      "announcement image upload",
    );
    const imageFileId = imgUpload.body.id;
    created.fileIds.push(imageFileId);

    const draft = await api(admin.cookie, "POST", "/v1/admin/announcements", {
      body: {
        title: `Media verify ${Date.now()}`,
        body: "Announcement with image for 0080 verify.",
        imageFileId,
      },
    });
    log("create announcement", draft.status, {
      id: draft.body.id,
      imageFileId: draft.body.imageFileId,
      status: draft.body.status,
    });
    assert(draft.status === 201 || draft.status === 200, "draft create failed");
    created.announcementId = draft.body.id;
    assert(draft.body.imageFileId === imageFileId, "AC-3/5 draft keeps imageFileId");

    const badAnn = await api(
      admin.cookie,
      "PATCH",
      `/v1/admin/announcements/${draft.body.id}`,
      { body: { imageFileId: badId } },
    );
    log("bad announcement image", badAnn.status, badAnn.body);
    assert(
      badAnn.status === 422,
      `AC-6 announcement expected 422, got ${badAnn.status}`,
    );

    const publish = await api(
      admin.cookie,
      "POST",
      `/v1/admin/announcements/${draft.body.id}/publish`,
      { body: { notify: false } },
    );
    log("publish", publish.status, { status: publish.body.status });
    assert(publish.status === 200, "publish failed");

    const memberRow = await client.query(
      `SELECT u.telegram_id AS tid
       FROM users u
       JOIN memberships m ON m.user_id = u.id
       WHERE m.status = 'active'
       LIMIT 1`,
    );
    assert(
      memberRow.rows[0]?.tid != null,
      "AC-5 requires an active member in local DB",
    );
    const member = await login(Number(memberRow.rows[0].tid), "miniapp");

    const memberGet = await api(
      member.cookie,
      "GET",
      `/v1/announcements/${draft.body.id}`,
      { origin: APP_ORIGIN },
    );
    log("member get announcement", memberGet.status, memberGet.body);
    assert(memberGet.status === 200, "member get failed");
    assert(
      memberGet.body.imageFileId === imageFileId,
      `AC-5 member detail imageFileId expected ${imageFileId}`,
    );
  } finally {
    if (created.announcementId) {
      await client.query(
        `UPDATE announcements SET unpublished_at = now() WHERE id = $1`,
        [created.announcementId],
      );
    }
    if (created.eventId) {
      await client
        .query(`DELETE FROM events WHERE id = $1`, [created.eventId])
        .catch(async () => {
          await client.query(
            `UPDATE events SET status = 'cancelled', cancel_reason = '0080 verify cleanup'
             WHERE id = $1`,
            [created.eventId],
          );
        });
    }
    await client.end();
  }

  console.log(
    "VERIFY PASS 0080 (API + schema; UI surfaces checked separately in browser)",
  );
}

main().catch((err) => {
  console.error("VERIFY FAIL", err);
  process.exit(1);
});
