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

export default function () {
  const initData = signInitData(BOT, { id: 300000 + (__VU % 400) });
  const auth = http.post(
    `${BASE}/v1/auth/telegram/miniapp`,
    JSON.stringify({ initData }),
    { headers: { "Content-Type": "application/json" } },
  );
  check(auth, { "auth 2xx": (r) => r.status >= 200 && r.status < 300 });
  const jar = http.cookieJar();
  check(http.get(`${BASE}/v1/home`, { jar }), {
    home: (r) => r.status < 500,
  });
  check(http.get(`${BASE}/v1/events`, { jar }), {
    events: (r) => r.status < 500,
  });
  check(http.get(`${BASE}/v1/ratings`, { jar }), {
    ratings: (r) => r.status < 500,
  });
  sleep(0.3);
}
