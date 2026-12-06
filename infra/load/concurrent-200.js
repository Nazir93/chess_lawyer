import http from "k6/http";
import { check, sleep } from "k6";
import { signInitData } from "./lib/initdata.js";

export const options = {
  vus: 200,
  duration: __ENV.DURATION || "2m",
  thresholds: {
    http_req_duration: ["p(95)<800"],
  },
};

const BASE = __ENV.BASE_URL;
const BOT = __ENV.STAGING_BOT_TOKEN;

const DEMO_IDS = [
  9000000001, 9000000002, 9000000003, 9000000004, 9000000005, 9000000006, 9000000007,
  9000000008, 9000000011,
];

export default function () {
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
  check(http.get(`${BASE}/v1/home`, { jar }), {
    home: (r) => r.status < 500 && r.status !== 429,
  });
  check(http.get(`${BASE}/v1/events`, { jar }), {
    events: (r) => r.status < 500 && r.status !== 429,
  });
  check(http.get(`${BASE}/v1/ratings`, { jar }), {
    ratings: (r) => r.status < 500 && r.status !== 429,
  });
  sleep(0.3);
}
