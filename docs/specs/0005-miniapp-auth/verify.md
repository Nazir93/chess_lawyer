# 0005 Verify checklist

## Commands / tests

- [x] verifyInitData: valid, bad/short hash, stale, future, plus-in-name → AC-1, AC-7 (vitest domain + live HTTP 401 codes)
- [x] Replay: second POST same hash with live session → 200 re-issue; after logout → new auth OK → AC-2 (live :3001; logout soft-revoke list fix)
- [x] Blocked user → 403 account_blocked → AC-3 (live seed status=blocked)
- [x] Success Set-Cookie `__Host-lcc_app` HttpOnly Secure; `/v1/me` works → AC-3 (live cookie flags + me 200)
- [x] Valkey down → 503 auth_unavailable → AC-6 (docker stop valkey; recover 200)
- [x] TELEGRAM_BOT_TOKEN required for staging/production api → AC-6 (env.test)
- [x] typecheck / depcruise green → AC-7

## Manual / device

- [ ] S01 → me-first → visitor S02 (no catalog) — API returns `base=visitor`; browser S02 blocked locally (`Secure` cookie over HTTP)
- [x] Empty initData outside Telegram → S16 open in Telegram (http://127.0.0.1:5176/ screenshot)
- [ ] Cookie probe Telegram iOS / Android / Desktop (required) — owed on real devices
- [ ] Note Telegram Web iframe cookie result (best-effort)
