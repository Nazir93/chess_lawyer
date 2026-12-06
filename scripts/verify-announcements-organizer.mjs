import { createRequire } from "node:module";
const require = createRequire(
  new URL("../apps/server/package.json", import.meta.url).href,
);
const pg = require("pg");
const API = process.env.VERIFY_API ?? "http://127.0.0.1:3001";

const client = new pg.Client({
  connectionString:
    process.env.DATABASE_URL ?? "postgresql://lcc:lcc@localhost:5433/lcc",
});
await client.connect();
const org = await client.query(
  `select u.telegram_id from users u
   join roles r on r.user_id = u.id
   where r.role = 'organizer' and r.scope_type = 'event'
   limit 1`,
);
if (!org.rows[0]) {
  console.log("NO_ORGANIZER");
  await client.end();
  process.exit(0);
}
const tid = Number(org.rows[0].telegram_id);
const res = await fetch(`${API}/v1/dev/sessions`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ telegramId: tid, client: "admin" }),
});
const setCookie = res.headers.getSetCookie?.() ?? [];
const raw =
  setCookie.find((c) => c.startsWith("__Host-lcc_")) ??
  res.headers.get("set-cookie") ??
  "";
const m = String(raw).match(/__Host-lcc_(?:app|admin)=([^;]+)/);
if (!m) {
  console.log("login failed", res.status, await res.text());
  process.exit(1);
}
const token = decodeURIComponent(m[1]);
const cookie = `__Host-lcc_admin=${encodeURIComponent(token)}`;
const list = await fetch(`${API}/v1/admin/announcements`, {
  headers: { Cookie: cookie, Origin: "http://localhost:5174" },
});
const text = await list.text();
console.log("organizer announcements", list.status, text);
await client.end();
if (list.status !== 403) process.exit(1);
console.log("organizer blocked OK");
