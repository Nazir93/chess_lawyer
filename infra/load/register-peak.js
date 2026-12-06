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

const DEMO_IDS = [
  9000000001, 9000000002, 9000000003, 9000000004, 9000000005, 9000000006, 9000000007,
  9000000008, 9000000009, 9000000010, 9000000011, 9000000012,
];

export default function () {
  const userId = DEMO_IDS[(__VU - 1) % DEMO_IDS.length];
  const initData = signInitData(
    BOT,
    { id: userId, username: `demo_${userId}` },
    `k6-reg-${__VU}-${__ITER}-${Date.now()}`,
  );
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
