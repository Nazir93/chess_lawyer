/**
 * Local verify for feature 23 / spec 0027.
 * Uses DEV_SESSION_ISSUER against API (default http://127.0.0.1:3001).
 */
import { createRequire } from "node:module";
const require = createRequire(
  new URL("../apps/server/package.json", import.meta.url).href,
);
const pg = require("pg");

const API = process.env.VERIFY_API ?? "http://127.0.0.1:3001";
const WEB_ORIGIN = process.env.WEB_ORIGIN ?? "http://localhost:5173";
const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://lcc:lcc@localhost:5433/lcc";

function log(label, status, body) {
  console.log(`${label} ${status}`);
  if (body !== undefined) console.log(body);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function loginMember(telegramId) {
  const res = await fetch(`${API}/v1/dev/sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ telegramId, client: "miniapp" }),
  });
  const setCookie = res.headers.getSetCookie?.() ?? [];
  const raw =
    setCookie.find((c) => c.startsWith("__Host-lcc_app=")) ??
    res.headers.get("set-cookie") ??
    "";
  const match = String(raw).match(/__Host-lcc_app=([^;]+)/);
  if (!match) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`no app cookie from login (${res.status}) ${errBody}`);
  }
  const body = await res.json();
  log("login", res.status, JSON.stringify(body));
  return {
    cookie: `__Host-lcc_app=${match[1]}`,
    userId: body.userId ?? body.id ?? null,
  };
}

async function api(cookie, method, path) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Cookie: cookie,
      Origin: WEB_ORIGIN,
    },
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

async function main() {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  const row = await client.query(
    `select u.telegram_id as tid, u.id as user_id, m.id as membership_id, m.number
     from users u
     join memberships m on m.user_id = u.id
     where m.status = 'active'
     order by m.number
     limit 1`,
  );
  assert(row.rows[0], "no active member in DB");
  const member = row.rows[0];
  console.log(
    `member telegram=${member.tid} number=${member.number} membership=${member.membership_id}`,
  );

  const { cookie } = await loginMember(Number(member.tid));

  const ratings = await api(cookie, "GET", "/v1/ratings?limit=20");
  log("ratings", ratings.status, JSON.stringify(ratings.body).slice(0, 800));
  assert(ratings.status === 200, "ratings not 200");
  assert(Array.isArray(ratings.body.items), "ratings.items missing");
  assert(ratings.body.items.length >= 1, "leaderboard empty");
  const first = ratings.body.items[0];
  assert(typeof first.rank === "number", "rank missing");
  assert(typeof first.rating === "number", "rating missing");
  assert("delta" in first, "delta missing");
  assert(typeof first.provisional === "boolean", "provisional missing");
  assert(typeof first.catalogVisible === "boolean", "catalogVisible missing");
  assert(first.rank === 1, `first row rank expected 1 got ${first.rank}`);

  const home = await api(cookie, "GET", "/v1/home");
  log(
    "home",
    home.status,
    JSON.stringify(home.body.sections ?? home.body).slice(0, 800),
  );
  assert(home.status === 200, "home not 200");
  assert(home.body.sections?.myRating, "home.myRating missing");
  assert(typeof home.body.sections.myRating.rating === "number", "myRating.rating");
  assert(
    typeof home.body.sections.myRating.provisional === "boolean",
    "myRating.provisional",
  );

  const profile = await api(cookie, "GET", "/v1/me/profile");
  log("profile", profile.status, JSON.stringify(profile.body.rating));
  assert(profile.status === 200, "profile not 200");
  assert(profile.body.rating?.rating != null, "profile.rating missing");

  const catalogUser = ratings.body.items.find((r) => r.catalogVisible)?.userId;
  if (catalogUser) {
    const detail = await api(cookie, "GET", `/v1/catalog/members/${catalogUser}`);
    log(
      "catalog_detail",
      detail.status,
      JSON.stringify({
        rating: detail.body.rating,
        tournaments: detail.body.tournamentHistory?.length,
        games: detail.body.games?.length,
      }),
    );
    assert(detail.status === 200, "catalog detail not 200");
    assert(detail.body.rating?.rating != null, "catalog.rating missing");
    assert(Array.isArray(detail.body.tournamentHistory), "history missing");
    assert(Array.isArray(detail.body.games), "games missing");
  } else {
    console.log("catalog_detail skipped (no catalogVisible row)");
  }

  const hidden = await client.query(
    `select u.id from users u
     join memberships m on m.user_id = u.id
     join profiles p on p.user_id = u.id
     where m.status = 'active'
       and coalesce((p.visibility_flags->>'showInCatalog')::boolean, true) = false
     limit 1`,
  );
  if (hidden.rows[0]) {
    const hid = await api(cookie, "GET", `/v1/catalog/members/${hidden.rows[0].id}`);
    log(
      "catalog_hidden",
      hid.status,
      typeof hid.body === "object" ? hid.body.code : hid.body,
    );
    assert(hid.status === 404, "hidden catalog should 404 for member");
  } else {
    console.log("catalog_hidden skipped (no hidden member)");
  }

  await client.end();
  console.log("OK feature 23 verify");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
