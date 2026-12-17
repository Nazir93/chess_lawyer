/** Local re-verify: promote with pending offer (0081 review fix). */
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";

function psql(sql) {
  return execSync(
    `docker exec lcc-local-postgres-1 psql -U lcc -d lcc -Atc ${JSON.stringify(sql)}`,
    { encoding: "utf8" },
  ).trim();
}

const API = "http://127.0.0.1:3000";
let cookie = "";

async function api(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.getSetCookie?.() ?? [];
  if (set.length) cookie = set.map((c) => c.split(";")[0]).join("; ");
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

const eventId = psql(
  `SELECT id FROM events WHERE status IN ('published','registration_closed') ORDER BY start_at DESC NULLS LAST LIMIT 1;`,
);
psql(
  `UPDATE events SET capacity = 2, registered_count = 1, status = 'published' WHERE id='${eventId}';`,
);
psql(
  `DELETE FROM seat_offers WHERE registration_id IN (SELECT id FROM registrations WHERE event_id='${eventId}');`,
);
psql(
  `DELETE FROM registrations WHERE event_id='${eventId}' AND status IN ('waitlisted','offered','offer_expired');`,
);
const regCount = Number(
  psql(
    `SELECT count(*) FROM registrations WHERE event_id='${eventId}' AND status='registered';`,
  ),
);
if (regCount === 0) {
  const mid = psql(`SELECT id FROM memberships ORDER BY number LIMIT 1;`);
  psql(
    `INSERT INTO registrations (id, event_id, member_id, status, created_at) VALUES ('${randomUUID()}','${eventId}','${mid}','registered',now());`,
  );
  psql(`UPDATE events SET registered_count = 1 WHERE id='${eventId}';`);
}

const free = psql(
  `SELECT id FROM memberships m WHERE NOT EXISTS (SELECT 1 FROM registrations r WHERE r.event_id='${eventId}' AND r.member_id=m.id) ORDER BY number LIMIT 2;`,
).split("\n");
const offeredReg = randomUUID();
const wlReg = randomUUID();
const offerId = randomUUID();
psql(
  `INSERT INTO registrations (id, event_id, member_id, status, waitlist_position, created_at) VALUES ('${offeredReg}','${eventId}','${free[0]}','offered',1,now()), ('${wlReg}','${eventId}','${free[1]}','waitlisted',2,now());`,
);
psql(
  `INSERT INTO seat_offers (id, registration_id, status, expires_at, offered_at) VALUES ('${offerId}','${offeredReg}','pending', now() + interval '1 hour', now());`,
);

await api("POST", "/v1/dev/sessions", {
  telegramId: 9000000001,
  client: "admin",
});

const steal = await api(
  "POST",
  `/v1/admin/events/${eventId}/registrations/${wlReg}/promote`,
  { reason: "should-fail-full" },
);
console.log(
  `promote_waitlisted_while_offer=${steal.status}:${JSON.stringify(steal.data).slice(0, 160)}`,
);

const seatOffered = await api(
  "POST",
  `/v1/admin/events/${eventId}/registrations/${offeredReg}/promote`,
  { reason: "seat-offered" },
);
console.log(
  `promote_offered=${seatOffered.status}:${JSON.stringify(seatOffered.data).slice(0, 160)}`,
);

const after = await api(
  "POST",
  `/v1/admin/events/${eventId}/registrations/${wlReg}/promote`,
  { reason: "now-full" },
);
console.log(
  `promote_waitlisted_after=${after.status}:${JSON.stringify(after.data).slice(0, 160)}`,
);

const offeredStatus = psql(
  `SELECT status || '|' || coalesce(waitlist_position::text,'null') FROM registrations WHERE id='${offeredReg}';`,
);
const offerStatus = psql(`SELECT status FROM seat_offers WHERE id='${offerId}';`);
const wlStatus = psql(
  `SELECT status || '|' || coalesce(waitlist_position::text,'null') FROM registrations WHERE id='${wlReg}';`,
);
console.log(`db_offered=${offeredStatus}`);
console.log(`db_offer=${offerStatus}`);
console.log(`db_waitlisted=${wlStatus}`);

const ok =
  steal.status === 409 &&
  steal.data?.code === "event_full" &&
  seatOffered.status === 200 &&
  offeredStatus === "registered|null" &&
  offerStatus === "expired" &&
  after.status === 409;

console.log(`VERDICT=${ok ? "PASS" : "FAIL"}`);
process.exit(ok ? 0 : 1);
