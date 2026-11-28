# 0006 Verify checklist

## Commands / tests

- [x] verifyTelegramLogin: valid, bad hash, empty field omitted, stale, future → AC-1, AC-8 (vitest domain)
- [x] Replay / live: POST login → cookie → me → AC-2, AC-3 (live :3001)
- [x] Mini App path still green (live miniapp suite) → AC-4
- [ ] SW: `/v1/me` response not stored in Cache Storage after browse → AC-5 (needs production SW build + HTTPS)
- [x] typecheck / depcruise green → AC-8

## Manual / device

- [x] Browser (not Telegram): P01 Login Widget screen (`Вход через Telegram` on http://127.0.0.1:5176/)
- [ ] Real Telegram Login Widget click (needs BotFather domain + real bot)
- [ ] Mini App path unchanged on device
- [ ] P02 iOS guide copy visible; dismiss persists
- [ ] Android/desktop install prompt when available
- [ ] Offline: shell + P04; no member data from cache
- [ ] Logout clears caches; me requires login again
- [ ] Cookie / Login probe: Safari iOS, Chrome Android, desktop Chrome/Edge
- [ ] Lighthouse installability (when icons + HTTPS staging)
