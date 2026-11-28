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

export default function () {
  const initData = signInitData(BOT, { id: 100000 + (__VU % 500) });
  const auth = http.post(
    `${BASE}/v1/auth/telegram/miniapp`,
    JSON.stringify({ initData }),
    { headers: { "Content-Type": "application/json" } },
  );
  check(auth, { "auth 2xx": (r) => r.status >= 200 && r.status < 300 });

  const jar = http.cookieJar();
  const home = http.get(`${BASE}/v1/home`, { jar });
  check(home, { "home 2xx": (r) => r.status >= 200 && r.status < 300 });
  const events = http.get(`${BASE}/v1/events`, { jar });
  check(events, { "events 2xx": (r) => r.status >= 200 && r.status < 300 });
  sleep(0.5);
}
