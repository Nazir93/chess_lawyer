import { createHmac } from "node:crypto";

const botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
const api = process.env.SELFTEST_API || "http://127.0.0.1:3000";

function signInitData(fields) {
  const params = new URLSearchParams(fields);
  params.delete("hash");
  params.delete("signature");
  const check = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secret).update(check).digest("hex");
  params.set("hash", hash);
  return params.toString();
}

const now = Math.floor(Date.now() / 1000);
const user = JSON.stringify({
  id: 7696243552,
  first_name: "Probe",
  username: "probe_user",
  language_code: "ru",
});

const cases = [
  {
    name: "minimal",
    initData: signInitData({
      user,
      auth_date: String(now),
    }),
  },
  {
    name: "with_signature_field",
    initData: signInitData({
      user,
      auth_date: String(now),
      query_id: "AAEAAAE",
      signature:
        "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    }),
  },
  {
    name: "cyrillic_name",
    initData: signInitData({
      user: JSON.stringify({
        id: 7696243552,
        first_name: "Назир",
        last_name: "Тест",
        username: "nazir",
        language_code: "ru",
      }),
      auth_date: String(now),
    }),
  },
];

const results = [];
for (const c of cases) {
  const res = await fetch(`${api}/v1/auth/telegram/miniapp`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ initData: c.initData }),
  });
  const body = await res.json().catch(() => null);
  results.push({
    name: c.name,
    status: res.status,
    code: body?.code ?? null,
    base: body?.base ?? null,
    userId: body?.userId ?? null,
    len: c.initData.length,
  });
}

console.log(JSON.stringify({ api, results }, null, 2));
