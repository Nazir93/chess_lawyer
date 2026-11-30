import http from "k6/http";
import { check, sleep } from "k6";
import { signInitData } from "./lib/initdata.js";

export const options = {
  vus: Number(__ENV.VUS || 300),
  duration: __ENV.DURATION || "1m",
};

const BASE = __ENV.BASE_URL;
const BOT = __ENV.STAGING_BOT_TOKEN;
const EVENT_ID = __ENV.EVENT_ID;
const CAPACITY = Number(__ENV.CAPACITY || 20);

export default function () {
  const userId = 200000 + __VU;
  const initData = signInitData(BOT, { id: userId });
  const auth = http.post(
    `${BASE}/v1/auth/telegram/miniapp`,
    JSON.stringify({ initData }),
    { headers: { "Content-Type": "application/json" } },
  );
  check(auth, { "auth ok": (r) => r.status >= 200 && r.status < 300 });
  const jar = http.cookieJar();
  const key = `k6-reg-${EVENT_ID}-${userId}`;
  const res = http.post(`${BASE}/v1/events/${EVENT_ID}/register`, "{}", {
    jar,
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
  });
  check(res, {
    "register 2xx or 409": (r) =>
      (r.status >= 200 && r.status < 300) || r.status === 409,
  });
  sleep(0.2);
}

export function handleSummary(data) {
  return {
    stdout: `register-peak done; assert post-run count ≤ ${CAPACITY} via admin API\n${JSON.stringify(data.metrics.http_reqs, null, 2)}\n`,
  };
}
