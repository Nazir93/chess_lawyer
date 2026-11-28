# Load test results (k6)

Run on **staging only**. Scripts: `infra/load/`.

**Status 2026-11-28:** scripts present under `infra/load/`; results empty until staging VPS (Q17) exists. Not a local substitute.

## Environment

- Date (UTC):
- Staging commit / image digest:
- VUs / duration:
- Rate limit override (`THROTTLE_OVERRIDE_HIGH`): yes / no
- Seeded fictional members (N):

## Scenarios

### 1. Mixed reads (NFR02)

- Script: `mixed-reads.js`
- VUs: 100
- p95 (ms):
- Pass if p95 ≤ 800:

### 2. Register peak (capacity)

- Script: `register-peak.js`
- VUs: 300 (example) vs event capacity 20
- Idempotency-Key per VU: yes
- Post-run registration count:
- Pass if count ≤ capacity:

### 3. Concurrent ceiling (NFR13)

- Script: `concurrent-200.js`
- VUs: 200
- p95 (ms):
- Pass if p95 ≤ 800:

## Notes

Auth: each VU signs Telegram `initData` with the **staging** bot token (no test-login endpoint).
