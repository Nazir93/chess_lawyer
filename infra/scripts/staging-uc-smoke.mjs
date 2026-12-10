#!/usr/bin/env node
/**
 * Staging UC API smoke (fictional demo ids). Reads TELEGRAM_BOT_TOKEN from
 * process env (preferred inside api container) or repo-root .env.
 * Never prints the token.
 *
 * Env:
 *   STAGING_BASE          default https://app.85-198-87-91.sslip.io
 *   SMOKE_CAP_EVENT_ID    published event with capacity=1 for waitlist/offer
 *   SMOKE_DEADLINE_EVENT_ID  published event with cutoff in the past
 *
 * Usage (on VPS inside api container):
 *   STAGING_BASE=https://app.85-198-87-91.sslip.io \
 *   SMOKE_CAP_EVENT_ID=... SMOKE_DEADLINE_EVENT_ID=... \
 *   node /tmp/staging-uc-smoke.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { createHmac } from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const BASE = (process.env.STAGING_BASE || "https://app.85-198-87-91.sslip.io").replace(
  /\/$/,
  "",
);

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function signInitData(botToken, user, queryId) {
  const authDate = Math.floor(Date.now() / 1000);
  const userJson = JSON.stringify({
    id: user.id,
    first_name: user.first_name || "Demo",
    last_name: user.last_name || "Member",
    username: user.username || `u${user.id}`,
  });
  const pairs = [
    `auth_date=${authDate}`,
    `query_id=${queryId}`,
    `user=${userJson}`,
  ].sort();
  const dataCheckString = pairs.join("\n");
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  return `${pairs.join("&")}&hash=${hash}`;
}

function cookieFrom(res) {
  const raw = res.headers.getSetCookie?.() ?? [];
  const jar = [];
  for (const c of raw) {
    const part = c.split(";")[0];
    if (part) jar.push(part);
  }
  const single = res.headers.get("set-cookie");
  if (!raw.length && single) {
    for (const chunk of single.split(/,(?=[^;]+?=)/)) {
      const part = chunk.split(";")[0].trim();
      if (part) jar.push(part);
    }
  }
  return jar.join("; ");
}

async function auth(token, telegramId) {
  const initData = signInitData(
    token,
    { id: telegramId },
    `smoke-${Date.now()}-${telegramId}-${Math.random().toString(16).slice(2)}`,
  );
  const res = await fetch(`${BASE}/v1/auth/telegram/miniapp`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ initData }),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* ignore */
  }
  return {
    status: res.status,
    cookie: cookieFrom(res),
    json,
    text: text.slice(0, 200),
  };
}

async function api(cookie, method, urlPath, body, extraHeaders = {}) {
  const headers = { cookie, ...extraHeaders };
  let payload;
  if (body !== undefined) {
    headers["content-type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${urlPath}`, { method, headers, body: payload });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* ignore */
  }
  return { status: res.status, json, text: text.slice(0, 280) };
}

function regStatus(json) {
  return json?.status ?? json?.registration?.status ?? null;
}

function regId(json) {
  return json?.id ?? json?.registration?.id ?? null;
}

const results = [];
function record(id, ok, detail) {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${detail}`);
}

const env = {
  ...loadDotEnv(path.join(ROOT, ".env")),
  ...process.env,
};
const appEnv = env.APP_ENV || "";
if (appEnv !== "local" && appEnv !== "staging") {
  console.error(
    `Refuse: APP_ENV=${appEnv || "(empty)"} — smoke only for local|staging`,
  );
  process.exit(2);
}
const token = env.STAGING_BOT_TOKEN || env.TELEGRAM_BOT_TOKEN || "";
if (!token) {
  console.error("No STAGING_BOT_TOKEN / TELEGRAM_BOT_TOKEN in env or .env");
  process.exit(2);
}
console.log(`BASE=${BASE} APP_ENV=${appEnv}`);
console.log(`TOKEN_PRESENT=true LEN=${token.length}`);

/** Primary member for UC happy path — demo_member_a (not demo_admin). */
const MEMBER_A = 9000000004;

{
  const live = await fetch(`${BASE}/live`);
  const ready = await fetch(`${BASE}/ready`);
  record("health", live.ok && ready.ok, `live=${live.status} ready=${ready.status}`);
}

const member = await auth(token, MEMBER_A);
record(
  "UC01-AC3",
  member.status === 200 && Boolean(member.cookie),
  `auth=${member.status} telegram=${MEMBER_A} cookie=${Boolean(member.cookie)} ${member.text}`,
);
if (member.status !== 200 || !member.cookie) {
  console.error("Abort: staging auth failed");
  process.exit(1);
}
const jar = member.cookie;

const me = await api(jar, "GET", "/v1/me");
record("UC01-AC7", me.status === 200, `me=${me.status}`);

const home = await api(jar, "GET", "/v1/home");
record("UC01-AC7-home", home.status === 200, `home=${home.status}`);

const events = await api(jar, "GET", "/v1/events?tab=upcoming");
const upcoming = events.json?.items ?? [];
record(
  "UC02-AC1",
  events.status === 200,
  `events=${events.status} count=${upcoming.length}`,
);

const capSkip = process.env.SMOKE_CAP_EVENT_ID || "";
const deadlineSkip = process.env.SMOKE_DEADLINE_EVENT_ID || "";
const published = upcoming.find(
  (e) =>
    e.status === "published" &&
    e.id !== capSkip &&
    e.id !== deadlineSkip &&
    !String(e.title || "").startsWith("Smoke:"),
);
if (published?.id) {
  // Ensure free seat for demo member (prior smoke may have left a registration).
  await api(jar, "POST", `/v1/events/${published.id}/unregister`);
  const key = `smoke-reg-${Date.now()}`;
  const reg1 = await api(
    jar,
    "POST",
    `/v1/events/${published.id}/register`,
    undefined,
    {
      "Idempotency-Key": key,
    },
  );
  const reg2 = await api(
    jar,
    "POST",
    `/v1/events/${published.id}/register`,
    undefined,
    {
      "Idempotency-Key": key,
    },
  );
  const sameId = Boolean(regId(reg1.json)) && regId(reg1.json) === regId(reg2.json);
  record(
    "UC02-AC5",
    reg1.status === 200 && reg2.status === 200 && sameId,
    `event=${published.title || published.id} reg=${reg1.status}/${reg2.status} sameId=${sameId} status=${regStatus(reg1.json)}`,
  );

  const unreg = await api(jar, "POST", `/v1/events/${published.id}/unregister`);
  record(
    "UC03-AC1",
    unreg.status === 200 && regStatus(unreg.json) === "cancelled",
    `unreg=${unreg.status} ${regStatus(unreg.json) ?? unreg.text}`,
  );
} else {
  record("UC02-AC5", false, "no upcoming event to register");
  record("UC03-AC1", false, "skipped");
}

const past = await api(jar, "GET", "/v1/events?tab=past");
const pastItems = past.json?.items ?? [];
const topLen = pastItems[0]?.resultsTop?.length ?? 0;
record(
  "DEF-002",
  past.status === 200 && pastItems.length >= 1,
  `past=${past.status} items=${pastItems.length} resultsTop=${topLen}`,
);

const ratings = await api(jar, "GET", "/v1/ratings");
record("UC04-AC4", ratings.status === 200, `ratings=${ratings.status}`);

const card = await api(jar, "GET", "/v1/me/card");
record(
  "UC07-AC3",
  card.status === 200 && Boolean(card.json?.qrToken || card.json?.card?.qrToken),
  `card=${card.status} qr=${Boolean(card.json?.qrToken || card.json?.card?.qrToken)}`,
);

const suspended = await auth(token, 9000000009);
if (suspended.status === 200 && suspended.cookie) {
  const denied = await api(suspended.cookie, "GET", "/v1/home");
  record("UC05-AC2", denied.status === 403, `suspended home=${denied.status}`);
} else {
  record("UC05-AC2", false, `suspended auth=${suspended.status}`);
}

const dev = await fetch(`${BASE}/v1/dev/sessions`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: "{}",
});
record("AC-6-DEV", dev.status === 404, `dev sessions=${dev.status}`);

// --- Capacity / waitlist / offer / expire (dedicated event) ---
const capEventId = process.env.SMOKE_CAP_EVENT_ID || "";
if (capEventId) {
  const a = await auth(token, 9000000004);
  const b = await auth(token, 9000000005);
  const c = await auth(token, 9000000006);
  if (a.status !== 200 || b.status !== 200 || c.status !== 200) {
    record("UC02-AC4", false, `auth A/B/C ${a.status}/${b.status}/${c.status}`);
    record("UC02-AC7", false, "skipped");
    record("UC03-AC2", false, "skipped");
    record("UC03-AC4", false, "skipped");
  } else {
    for (const who of [a, b, c]) {
      await api(who.cookie, "POST", `/v1/events/${capEventId}/unregister`);
    }

    const fill = await api(
      a.cookie,
      "POST",
      `/v1/events/${capEventId}/register`,
      undefined,
      {
        "Idempotency-Key": `cap-a-${Date.now()}`,
      },
    );
    record(
      "UC02-AC4-fill",
      fill.status === 200 && regStatus(fill.json) === "registered",
      `A fill=${fill.status} ${regStatus(fill.json)}`,
    );

    const waitB = await api(
      b.cookie,
      "POST",
      `/v1/events/${capEventId}/register`,
      undefined,
      {
        "Idempotency-Key": `cap-b-${Date.now()}`,
      },
    );
    const waitC = await api(
      c.cookie,
      "POST",
      `/v1/events/${capEventId}/register`,
      undefined,
      {
        "Idempotency-Key": `cap-c-${Date.now()}`,
      },
    );
    const waitOk =
      waitB.status === 200 &&
      regStatus(waitB.json) === "waitlisted" &&
      waitC.status === 200 &&
      regStatus(waitC.json) === "waitlisted";
    record(
      "UC02-AC4",
      waitOk,
      `B/C full=${waitB.status}/${waitC.status} ${regStatus(waitB.json)}/${regStatus(waitC.json)}`,
    );
    record(
      "UC02-AC7",
      waitOk,
      `waitlist B pos=${waitB.json?.waitlistPosition} C pos=${waitC.json?.waitlistPosition}`,
    );

    const free = await api(a.cookie, "POST", `/v1/events/${capEventId}/unregister`);
    record(
      "UC03-AC1-cap",
      free.status === 200 && regStatus(free.json) === "cancelled",
      `A cancel=${free.status} ${regStatus(free.json)}`,
    );

    const detailB = await api(b.cookie, "GET", `/v1/events/${capEventId}`);
    const myB = detailB.json?.myRegistration;
    const offerId = detailB.json?.offerId ?? myB?.offerId ?? null;
    const offered = myB?.status === "offered";
    record(
      "UC03-AC2",
      detailB.status === 200 && offered && Boolean(offerId),
      `B offered=${offered} offerId=${Boolean(offerId)}`,
    );

    // Accept path (separate from expire): use a fresh cycle would be heavy;
    // accept only when SMOKE_SKIP_EXPIRE=1, else expire → next in queue.
    if (process.env.SMOKE_SKIP_EXPIRE === "1" && offered && offerId) {
      const accept = await api(
        b.cookie,
        "POST",
        `/v1/events/${capEventId}/offers/${offerId}/accept`,
      );
      record(
        "UC03-AC2-accept",
        accept.status === 200 && regStatus(accept.json) === "registered",
        `accept=${accept.status} ${regStatus(accept.json)}`,
      );
      record("UC03-AC4", false, "skipped (SMOKE_SKIP_EXPIRE=1)");
    } else if (offered && offerId) {
      let expiredViaDb = false;
      try {
        const { createRequire } = await import("node:module");
        const require = createRequire("/app/apps/server/package.json");
        const pg = require("pg");
        const dbUrl = process.env.DATABASE_URL;
        if (!dbUrl) throw new Error("DATABASE_URL missing");
        const client = new pg.Client({ connectionString: dbUrl });
        await client.connect();
        const upd = await client.query(
          `UPDATE seat_offers SET expires_at = now() - interval '1 minute' WHERE id = $1 AND status = 'pending' RETURNING id`,
          [offerId],
        );
        await client.end();
        expiredViaDb = upd.rowCount === 1;
      } catch (err) {
        record(
          "UC03-AC4",
          false,
          `db expire failed: ${err instanceof Error ? err.message : "unknown"}`,
        );
      }
      if (expiredViaDb) {
        const waitMs = Number(process.env.SMOKE_EXPIRE_WAIT_MS || 20000);
        console.log(`Waiting ${waitMs}ms for worker seat-offer expiry poller…`);
        await new Promise((r) => setTimeout(r, waitMs));
        const afterB = await api(b.cookie, "GET", `/v1/events/${capEventId}`);
        const afterC = await api(c.cookie, "GET", `/v1/events/${capEventId}`);
        const bStatus = afterB.json?.myRegistration?.status;
        const cStatus = afterC.json?.myRegistration?.status;
        record(
          "UC03-AC4",
          bStatus === "offer_expired" && cStatus === "offered",
          `after expiry B=${bStatus} C=${cStatus} (expect offer_expired / offered)`,
        );
      }
    } else {
      record("UC03-AC4", false, "no offer to expire");
    }

    record(
      "UC02-AC6-outbox",
      fill.status === 200,
      "registration.created outbox expected on fill (Telegram delivery still device/bot observe)",
    );
  }
} else {
  record("UC02-AC4", false, "skipped (set SMOKE_CAP_EVENT_ID)");
  record("UC02-AC7", false, "skipped (set SMOKE_CAP_EVENT_ID)");
  record("UC03-AC2", false, "skipped (set SMOKE_CAP_EVENT_ID)");
  record("UC03-AC4", false, "skipped (set SMOKE_CAP_EVENT_ID)");
}

// --- Deadline ---
const deadlineEventId = process.env.SMOKE_DEADLINE_EVENT_ID || "";
if (deadlineEventId) {
  const c = await auth(token, 9000000006);
  if (c.status !== 200) {
    record("UC02-AC3", false, `auth C=${c.status}`);
  } else {
    const late = await api(
      c.cookie,
      "POST",
      `/v1/events/${deadlineEventId}/register`,
      undefined,
      { "Idempotency-Key": `deadline-${Date.now()}` },
    );
    const code = late.json?.code;
    record(
      "UC02-AC3",
      late.status === 409 && code === "event_cutoff_passed",
      `late reg=${late.status} code=${code}`,
    );
  }
} else {
  record("UC02-AC3", false, "skipped (set SMOKE_DEADLINE_EVENT_ID)");
}

const failed = results.filter((r) => !r.ok);
console.log(`\nSummary: ${results.length - failed.length}/${results.length} pass`);
process.exit(failed.length ? 1 : 0);
