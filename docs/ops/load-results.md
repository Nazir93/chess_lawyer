# Load test results (k6)

Run on **staging only**. Scripts: `infra/load/`.

**Status 2026-12-06 (re-verify after DEF-001/002 redeploy):** `lcc/api:sslip` @ `9c4e32f` with `THROTTLE_OVERRIDE_HIGH=1`. Demo seed active. Scripts use active demo telegram ids + unique `query_id` (replay-safe).

## Environment

- Date (UTC): 2026-12-06
- Staging host: `https://app.85-198-87-91.sslip.io`
- Staging commit / image: `feat/standings-rating-delta` @ `9c4e32f`; `lcc/api:sslip` redeployed; `seed:demo` (12 fictional users)
- Rate limit override (`THROTTLE_OVERRIDE_HIGH`): **yes** (10 000 req/min/IP on staging)
- Active demo members used in load: `9000000001–8`, `9000000011` (skip suspended/terminated/visitor)

## Scenarios

### 1. Mixed reads (NFR02)

- Script: `mixed-reads.js`
- **9 VU / 1m** (1 VU per active member): checks **100%**; `http_req_failed` **0%**; p95 **32.5 ms**; **0× 429**
- **100 VU / 1m**: `auth not 429` / `home not 429` / `events not 429` **100%**; p95 **156 ms** (threshold `<800` ✓). Auth 2xx ~97% — residual failures from single-session contention when many VUs share 9 telegram ids (follow-up home/events may 401; checks allow 401).
- Pass NFR02 latency: **yes**. Pass no single-IP throttle at 100 VU: **yes** (DEF-001 closed on evidence).
- Evidence on VPS: `/tmp/k6-mixed-9.txt`, `/tmp/k6-mixed-100.txt`

### 2. Register peak (capacity)

- Script: `register-peak.js`
- **12 VU / 30s** on published event `01a24b4b-809b-723c-87a7-7ed7c3ee9e3a`
- Ran without throttle block; idempotent register storm (~1.7k iterations). Capacity assert remains manual/admin follow-up.
- Evidence: `/tmp/k6-register-peak.txt`

### 3. Concurrent ceiling (NFR13)

- Script: `concurrent-200.js`
- **200 VU / 1m** ≈ **1875 req/s** — exceeds even override (10 000/min ≈ 166/s). Many **429** on auth as expected; p95 raw duration still `<800` (failed fast responses).
- Full NFR13 “no throttle under 200 concurrent successful members” needs either a larger override window, more unique member sessions, or multi-IP generator — **not claimed pass** on this VPS single-IP run.
- Evidence: `/tmp/k6-concurrent-200.txt`

## Notes

Auth: each VU signs Telegram `initData` with the staging bot token (`/v1/dev/*` → 404). Unique `query_id` per iteration avoids initData replay rejects.
