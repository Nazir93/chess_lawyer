/**
 * Local verify for feature 22 / spec 0026.
 * Uses DEV_SESSION_ISSUER against API on PORT (default 3001).
 * Prints status codes and JSON bodies only (no cookies).
 */
import { randomUUID } from "node:crypto";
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

async function loginAdmin() {
  const res = await fetch(`${API}/v1/dev/sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ telegramId: 9003001, client: "admin" }),
  });
  const setCookie = res.headers.getSetCookie?.() ?? [];
  const raw =
    setCookie.find((c) => c.startsWith("__Host-lcc_app=")) ??
    res.headers.get("set-cookie") ??
    "";
  const match = String(raw).match(/__Host-lcc_app=([^;]+)/);
  if (!match) {
    throw new Error(`no app cookie from login (${res.status})`);
  }
  const token = decodeURIComponent(match[1]);
  const body = await res.json();
  log("login", res.status, JSON.stringify(body));
  return `__Host-lcc_admin=${encodeURIComponent(token)}`;
}

async function api(cookie, method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Cookie: cookie,
      Origin: ADMIN_ORIGIN,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let parsed = text;
  try {
    parsed = JSON.stringify(JSON.parse(text));
  } catch {
    /* keep text */
  }
  return { status: res.status, body: parsed };
}

async function seedTournament(client) {
  const adminId = "da9f8ac4-1ebb-4c8a-99d5-1759947134eb";
  const whiteId = "01a21a48-c340-77eb-b1d9-ab3d36d76850";
  const blackUser = randomUUID();
  const blackId = randomUUID();
  const venueId = randomUUID();
  const eventId = randomUUID();
  const tournamentId = randomUUID();
  const gameId = randomUUID();
  const lineageId = randomUUID();
  const outboxId = randomUUID();

  await client.query(
    `insert into users (id, telegram_id, status) values ($1, 9009402, 'active')
     on conflict do nothing`,
    [blackUser],
  );
  // ensure user exists even if conflict skipped wrong id
  const u = await client.query(
    `select id from users where telegram_id = 9009402 limit 1`,
  );
  const blackUserId = u.rows[0]?.id ?? blackUser;
  if (!u.rows[0]) {
    await client.query(
      `insert into users (id, telegram_id, status) values ($1, 9009402, 'active')`,
      [blackUserId],
    );
  }

  await client.query(
    `insert into memberships (id, user_id, number, type, honorary, start_date, status)
     values ($1, $2, 'LCC-VERIFY-B', 'regular', false, current_date, 'active')
     on conflict do nothing`,
    [blackId, blackUserId],
  );
  const m = await client.query(
    `select id from memberships where number = 'LCC-VERIFY-B' limit 1`,
  );
  const blackMemberId = m.rows[0].id;

  await client.query(
    `insert into venues (id, name, address, created_by)
     values ($1, 'Verify Hall', 'Moscow', $2)
     on conflict do nothing`,
    [venueId, adminId],
  );
  const v = await client.query(
    `select id from venues where name = 'Verify Hall' limit 1`,
  );
  const venue = v.rows[0].id;

  await client.query(
    `insert into events (
       id, type, title, venue_id, start_at, cutoff_at, status, free_play_after, created_by
     ) values (
       $1, 'tournament', 'Rating Verify', $2,
       now() - interval '1 day', now() - interval '2 days',
       'completed', false, $3
     )`,
    [eventId, venue, adminId],
  );

  await client.query(
    `insert into tournaments (
       id, event_id, system, time_control, rounds, tiebreaks,
       rating_policy, status, published_at, published_by
     ) values (
       $1, $2, 'swiss', '15+5', 1, '[]'::jsonb,
       'rated', 'published', now(), $3
     )`,
    [tournamentId, eventId, adminId],
  );

  await client.query(
    `insert into games_results (
       id, tournament_id, lineage_id, version, round_no, board_no,
       white_member_id, black_member_id, result, is_rated, is_current, created_by
     ) values (
       $1, $2, $3, 1, 1, 1, $4, $5, 'white_win', true, true, $6
     )`,
    [gameId, tournamentId, lineageId, whiteId, blackMemberId, adminId],
  );

  await client.query(
    `insert into outbox_messages (id, topic, payload)
     values ($1, 'tournament.published', $2::jsonb)`,
    [outboxId, JSON.stringify({ tournamentId })],
  );

  await client.query(
    `insert into outbox_messages (id, topic, payload)
     values ($1, 'membership.granted', $2::jsonb),
            ($3, 'membership.granted', $4::jsonb)`,
    [
      randomUUID(),
      JSON.stringify({ membershipId: whiteId }),
      randomUUID(),
      JSON.stringify({ membershipId: blackMemberId }),
    ],
  );

  return { tournamentId, whiteId, blackMemberId };
}

async function main() {
  const cookie = await loginAdmin();
  const ledger1 = await api(cookie, "GET", "/v1/admin/rating/ledger");
  log("ledger_before", ledger1.status, ledger1.body);

  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  const seed = await seedTournament(client);
  console.log(
    `seeded tournament=${seed.tournamentId} white=${seed.whiteId} black=${seed.blackMemberId}`,
  );

  // Wait for rating poller (3s interval)
  await new Promise((r) => setTimeout(r, 8000));

  const ratings = await client.query(
    `select member_id, lcc_rating, rated_games_count from member_ratings
     where member_id = any($1::uuid[]) order by member_id`,
    [[seed.whiteId, seed.blackMemberId]],
  );
  console.log("ratings", JSON.stringify(ratings.rows));

  const ledgerRows = await client.query(
    `select member_id, old_rating, delta, new_rating, formula_version
     from rating_ledger where tournament_id = $1 order by member_id`,
    [seed.tournamentId],
  );
  console.log("ledger_db", JSON.stringify(ledgerRows.rows));

  const ledger2 = await api(cookie, "GET", `/v1/admin/rating/ledger?limit=20`);
  log("ledger_after", ledger2.status, ledger2.body);

  const recalc = await api(cookie, "POST", "/v1/admin/rating/recalculate", {
    tournamentId: seed.tournamentId,
  });
  log("recalculate", recalc.status, recalc.body);

  const audit = await client.query(
    `select action, entity_id from audit_logs
     where action = 'RATING_RECALCULATE' order by created_at desc limit 1`,
  );
  console.log("audit", JSON.stringify(audit.rows));

  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
