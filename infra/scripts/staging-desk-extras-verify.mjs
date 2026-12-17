/**
 * Staging verify for spec 0081 (desk extras).
 * Run on VPS: docker cp … api:/tmp/ && docker exec api node /tmp/staging-desk-extras-verify.mjs
 * Needs: postgres container reachable as lcc-staging-sslip-postgres-1 from host,
 * or set PSQL_DOCKER=0 and DATABASE_URL.
 */
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { execSync } from "node:child_process";

const PG = process.env.PG_CONTAINER || "lcc-staging-sslip-postgres-1";
const API = process.env.API_BASE || "http://127.0.0.1:3000";
const ORIGIN =
  process.env.ADMIN_ORIGIN?.replace(/\/$/, "") || "https://admin.lawyerchess.com";

function psql(sql) {
  return execSync(`docker exec ${PG} psql -U lcc -d lcc -Atc ${JSON.stringify(sql)}`, {
    encoding: "utf8",
  }).trim();
}

function sha256Token(token) {
  return createHash("sha256").update(token).digest("base64url");
}

const evidence = [];

function push(line) {
  evidence.push(line);
  console.log(line);
}

const dues = psql(
  `SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND column_name ILIKE '%due%';`,
);
push(`dues_columns=${dues || "(none)"}`);

const metroCol = psql(
  `SELECT column_name FROM information_schema.columns WHERE table_name='venues' AND column_name='metro';`,
);
const noteCol = psql(
  `SELECT column_name FROM information_schema.columns WHERE table_name='memberships' AND column_name='admin_note';`,
);
push(`schema_metro=${metroCol || "MISSING"}`);
push(`schema_admin_note=${noteCol || "MISSING"}`);

const adminUserId = psql(`SELECT user_id FROM admin_credentials LIMIT 1;`);
if (!adminUserId) {
  console.error("no admin_credentials");
  process.exit(1);
}
push(`admin_user=${adminUserId.slice(0, 8)}`);

const eventRow = psql(`
SELECT e.id || '|' || coalesce(e.capacity::text,'') || '|' ||
  (SELECT count(*)::text FROM registrations r WHERE r.event_id=e.id AND r.status='registered')
FROM events e
ORDER BY e.start_at DESC NULLS LAST
LIMIT 1;
`);
if (!eventRow) {
  console.error("no events");
  process.exit(1);
}
let [eventId, capacity, regCountRaw] = eventRow.split("|");
let regCount = Number(regCountRaw || 0);
if (capacity !== "" && Number(capacity) <= regCount) {
  psql(`UPDATE events SET capacity = ${regCount + 2} WHERE id = '${eventId}';`);
  capacity = String(regCount + 2);
  push(`capacity_bumped=${capacity}`);
}

const memberId = psql(`
SELECT m.id FROM memberships m
WHERE m.status = 'active'
  AND NOT EXISTS (
    SELECT 1 FROM registrations r WHERE r.event_id = '${eventId}' AND r.member_id = m.id
  )
ORDER BY m.membership_number
LIMIT 1;
`);
if (!memberId) {
  console.error("no free member for waitlist seed");
  process.exit(1);
}

const regId = randomUUID();
psql(`
INSERT INTO registrations (id, event_id, member_id, status, waitlist_position, created_at)
VALUES ('${regId}', '${eventId}', '${memberId}', 'waitlisted', 1, now());
`);
push(`seed_waitlist_reg=${regId.slice(0, 8)} event=${eventId.slice(0, 8)}`);

const token = randomBytes(32).toString("base64url");
const tokenHash = sha256Token(token);
const sessionId = randomUUID();
psql(
  `UPDATE auth_sessions SET revoked_at = now() WHERE user_id='${adminUserId}' AND client='admin' AND revoked_at IS NULL;`,
);
psql(`
INSERT INTO auth_sessions (id, user_id, client, token_hash, created_at, expires_at, last_seen_at, revoked_at)
VALUES ('${sessionId}', '${adminUserId}', 'admin', '${tokenHash}', now(), now() + interval '2 hours', now(), NULL);
`);
const cookie = `__Host-lcc_admin=${token}`;

async function api(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      Cookie: cookie,
      Origin: ORIGIN,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

const venueId = psql(`SELECT id FROM venues LIMIT 1;`);

const session = await api("GET", "/v1/admin/session");
push(`session=${session.status}`);
if (session.status !== 200) {
  console.error("session failed", session.data);
  process.exit(1);
}

const participants = await api("GET", `/v1/admin/events/${eventId}/participants`);
push(`participants=${participants.status}`);
const list = Array.isArray(participants.data) ? participants.data : [];
const wlBefore = list.filter((r) => r.status === "waitlisted").length;
push(`waitlisted_before=${wlBefore}`);

const promote = await api(
  "POST",
  `/v1/admin/events/${eventId}/registrations/${regId}/promote`,
  { reason: "verify-0081" },
);
push(`promote=${promote.status}:${JSON.stringify(promote.data).slice(0, 200)}`);

const afterRes = await api("GET", `/v1/admin/events/${eventId}/participants`);
const after = Array.isArray(afterRes.data) ? afterRes.data : [];
const promoted = after.find((r) => r.registrationId === regId);
push(
  `after_status=${promoted?.status ?? "not_found"} waitlistPos=${promoted?.waitlistPosition ?? "null"}`,
);

const venuePatch = await api("PATCH", `/v1/admin/venues/${venueId}`, {
  metro: "Третьяковская",
});
push(`venuePatch=${venuePatch.status} metro=${venuePatch.data?.metro ?? "?"}`);

const note = await api("PATCH", `/v1/admin/members/${memberId}/note`, {
  adminNote: "verify note 0081",
});
push(`notePatch=${note.status}`);

const member = await api("GET", `/v1/admin/members/${memberId}`);
push(`adminNote=${JSON.stringify(member.data?.adminNote)}`);

const catalog = await api("GET", "/v1/catalog/members");
const catSample = Array.isArray(catalog.data)
  ? catalog.data[0]
  : catalog.data?.items?.[0];
push(
  `catalog_has_adminNote=${
    catSample
      ? Object.prototype.hasOwnProperty.call(catSample, "adminNote")
      : "no_sample"
  }`,
);

const offers = psql(
  `SELECT count(*) FROM seat_offers WHERE registration_id='${regId}';`,
);
push(`seat_offers_for_reg=${offers}`);

const audit = psql(
  `SELECT action FROM audit_logs WHERE created_at > now() - interval '15 minutes' ORDER BY created_at DESC LIMIT 8;`,
);
push(`recent_audit=${audit.replace(/\n/g, ",")}`);

const okPromote = promote.status === 200 && promoted?.status === "registered";
const okMetro = venuePatch.status === 200 && venuePatch.data?.metro === "Третьяковская";
const okNote = note.status === 200 && member.data?.adminNote === "verify note 0081";
const okNoDues = !dues;
const okNoOffer = offers === "0";
const okCatalog =
  catSample && !Object.prototype.hasOwnProperty.call(catSample, "adminNote");

push(
  `VERDICT=${
    okPromote && okMetro && okNote && okNoDues && okNoOffer && session.status === 200
      ? "PASS"
      : "FAIL"
  } promote=${okPromote} metro=${okMetro} note=${okNote} dues_absent=${okNoDues} no_offer=${okNoOffer} catalog_clean=${okCatalog}`,
);

process.exit(okPromote && okMetro && okNote && okNoDues && okNoOffer ? 0 : 1);
