# Verify: Web Push PWA · spec 0024

## Commands

- [x] `vitest` push-eligibility + web push helper → passed → AC-2, AC-3, AC-5
- [x] `tsc --noEmit` server + web → clean
- [x] `pnpm depcruise` → green
- [x] `pnpm --filter @lcc/web build` → injectManifest `dist/sw.js` with push handlers → AC-5

## Surfaces

- [x] `GET /v1/push/vapid-public-key` auth + publicKey → AC-1
- [x] `POST /v1/push/subscribe` upsert + `DELETE` endpoint/all soft-revoke → AC-1, AC-4
- [x] Outbox `membership.restored` → notifications rows `bot`/`in_app`/`push`; push body without PDn → AC-2, AC-3
- [x] Prefs `webPush` via `PATCH /v1/me/notification-prefs` → AC-3
- [x] Home P03 explain + Profile S15 toggle; SW `push`/`notificationclick` → AC-5

## Live (local API :3001, VAPID in `.env`)

- [x] Dev session member `9009201` subscribe/unsubscribe
- [x] Push delivery_status `failed` on fake FCM endpoint (send attempted)
- [x] DELETE all → 0 active `push_subscriptions`

## AC coverage

AC-1…AC-5 met.
