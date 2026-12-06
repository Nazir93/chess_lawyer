# Load test results (k6)

Run on **staging only**. Scripts: `infra/load/`.

**Status 2026-12-06:** staging sslip live; first mixed-reads evidence recorded. `THROTTLE_OVERRIDE_HIGH` now wired in API (staging/local only; sslip compose defaults on). **Re-run** 100 VU mixed-reads + register-peak + concurrent-200 after redeploying `lcc/api:sslip` with the fix; point scripts at demo telegram ids 9000000001–12.

## Environment

- Date (UTC): 2026-12-06
- Staging host: `https://app.85-198-87-91.sslip.io`
- Staging commit / image: local branch `feat/standings-rating-delta` @ `6f7fe09`; images `lcc/api:sslip` + `lcc/web:sslip` redeployed 2026-12-06; `seed:demo` applied (12 users, fictional)
- VUs / duration: **25 VU / 1m** (`mixed-reads.js`) — reduced smoke on small VPS
- Rate limit override (`THROTTLE_OVERRIDE_HIGH`): **no** (env flag exists on full staging compose but is not read by `apps/server`)
- Seeded fictional members (N): 12 users / active members from demo seed

## Scenarios

### 1. Mixed reads (NFR02)

- Script: `mixed-reads.js`
- VUs: 25 (target NFR02 is 100 — not reached)
- p95 (ms): **3.68** overall `http_req_duration` (threshold `p(95)<800` ✓ on raw duration)
- Successful-response p95: ~136 ms (subset `expected_response:true`)
- Checks: auth 2xx **3%** (116/2966); home/events **0%** — almost all follow-up calls after 429 / non-member initData IDs
- Pass if p95 ≤ 800: **latency yes; scenario fail** (rate limit + script uses `100000+VU` telegram ids without membership)
- Evidence file on VPS: `/tmp/k6-mixed-reads.txt`

### 2. Register peak (capacity)

- Script: `register-peak.js`
- Status: **blocked** (same single-IP throttle; need override + published capacity event)

### 3. Concurrent ceiling (NFR13)

- Script: `concurrent-200.js`
- Status: **blocked** (same)

## Notes

Auth: each VU signs Telegram `initData` with the **staging** bot token (no DEV_SESSION; `/v1/dev/*` → 404).

Follow-up before act NFR sign-off:

1. Wire `THROTTLE_OVERRIDE_HIGH` in `app.api.module.ts` for staging load windows.
2. Point load scripts at demo membership telegram ids (9000000001–12) or seed load cohort.
3. Re-run 100 VU mixed-reads + register-peak + concurrent-200; paste numbers here.
