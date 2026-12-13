/**
 * Staging smoke for spec 0072 (runs inside api container on VPS).
 * Usage: docker cp ... api:/tmp/ && docker exec api node /tmp/staging-desk-verify.mjs
 */
const login = process.env.ADMIN_BOOTSTRAP_LOGIN || "admin";
const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
if (!password) {
  console.error("SKIP: ADMIN_BOOTSTRAP_PASSWORD not set in container env");
  process.exit(2);
}

function pickCookie(setCookie) {
  if (!setCookie) return "";
  const parts = Array.isArray(setCookie) ? setCookie : [setCookie];
  return parts
    .map((c) => c.split(";")[0])
    .filter(Boolean)
    .join("; ");
}

async function jsonFetch(path, { method = "GET", body, cookie, origin }) {
  const headers = { Accept: "application/json" };
  if (body) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;
  if (origin) headers.Origin = origin;
  const res = await fetch(`http://127.0.0.1:3000${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return {
    status: res.status,
    data,
    cookie: pickCookie(res.headers.getSetCookie?.() ?? res.headers.get("set-cookie")),
  };
}

const adminOrigin =
  process.env.ADMIN_ORIGIN?.replace(/\/$/, "") || "https://admin.lawyerchess.com";

const results = [];

const loginRes = await jsonFetch("/v1/auth/admin/password/login", {
  method: "POST",
  body: { login, password },
});
results.push(`password_login=${loginRes.status}`);
if (loginRes.status !== 200) {
  console.log(results.join("\n"));
  process.exit(1);
}
if (
  loginRes.data?.status === "mfa_challenge_required" ||
  loginRes.data?.status === "mfa_required"
) {
  results.push("mfa=required (desk API checks need TOTP; password login OK)");
  console.log(results.join("\n"));
  process.exit(0);
}
if (loginRes.data?.status !== "mfa_enrollment_required" && !loginRes.data?.userId) {
  results.push(`unexpected_login_shape=${JSON.stringify(loginRes.data).slice(0, 120)}`);
  console.log(results.join("\n"));
  process.exit(1);
}

let cookie = loginRes.cookie;
const session = await jsonFetch("/v1/admin/session", { cookie });
results.push(`admin_session=${session.status}`);
if (session.status !== 200) {
  console.log(results.join("\n"));
  process.exit(1);
}

const preview = await jsonFetch("/v1/admin/broadcasts/preview", { cookie });
results.push(
  `broadcast_preview=${preview.status}:estimate=${preview.data?.recipientEstimate}`,
);

const test = await jsonFetch("/v1/admin/broadcasts/test", {
  method: "POST",
  cookie,
  origin: adminOrigin,
  body: {
    reason: "club_news",
    note: "desk-verify",
    title: "verify",
    body: "verify",
  },
});
results.push(
  `broadcast_test=${test.status}:recipientEstimate=${test.data?.recipientEstimate}`,
);

const members = await jsonFetch("/v1/admin/members?status=active&limit=1", { cookie });
const mid = members.data?.items?.[0]?.id;
const uid = members.data?.items?.[0]?.userId;
results.push(
  `admin_members=${members.status}:sample=${mid ? mid.slice(0, 8) : "none"}`,
);

if (uid) {
  const cat = await jsonFetch(`/v1/catalog/members/${uid}`, {
    cookie,
    origin: adminOrigin,
  });
  results.push(`catalog_member=${cat.status}`);
}

if (mid) {
  const detail = await jsonFetch(`/v1/admin/members/${mid}`, { cookie });
  results.push(`member_detail=${detail.status}`);
}

console.log(results.join("\n"));
process.exit(test.status === 200 ? 0 : 1);
