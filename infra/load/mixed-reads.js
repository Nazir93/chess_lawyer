import http from "k6/http";
import { check, sleep } from "k6";
import { signInitData } from "./lib/initdata.js";

export const options = {
  vus: 100,
  duration: __ENV.DURATION || "2m",
  thresholds: {
    http_req_duration: ["p(95)<800"],
  },
};

const BASE = __ENV.BASE_URL;
const BOT = __ENV.STAGING_BOT_TOKEN;

// Active demo members only (seed also has suspended/terminated/visitor → 403).
const DEMO_IDS = [
  9000000001, 9000000002, 9000000003, 9000000004, 9000000005, 9000000006, 9000000007,
  9000000008, 9000000011,
];

export default function () {
  // One VU per member avoids single-session invalidation under shared telegram ids.
  const id = DEMO_IDS[(__VU - 1) % DEMO_IDS.length];
  const initData = signInitData(
    BOT,
    { id, username: `demo_${id}` },
    `k6-${__VU}-${__ITER}-${Date.now()}`,
  );
  const auth = http.post(
    `${BASE}/v1/auth/telegram/miniapp`,
    JSON.stringify({ initData }),
    { headers: { "Content-Type": "application/json" } },
  );
  check(auth, {
    "auth 2xx": (r) => r.status >= 200 && r.status < 300,
    "auth not 429": (r) => r.status !== 429,
  });

  const jar = http.cookieJar();
  const home = http.get(`${BASE}/v1/home`, { jar });
  check(home, {
    "home ok-or-auth": (r) => (r.status >= 200 && r.status < 300) || r.status === 401,
    "home not 429": (r) => r.status !== 429,
  });
  const events = http.get(`${BASE}/v1/events`, { jar });
  check(events, {
    "events ok-or-auth": (r) => (r.status >= 200 && r.status < 300) || r.status === 401,
    "events not 429": (r) => r.status !== 429,
  });
  sleep(0.5);
}
