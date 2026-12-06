# 0024. Web Push в PWA (P03)

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Дополнительный канал уведомлений для установленной PWA по VAPID. Бот остаётся основным. Разрешение только после объяснения и жеста пользователя (на iOS — только в standalone). Подписки в `push_subscriptions`; доставка из `NotifyDispatchService` без ПДн в тексте. Выход и приостановка снимают подписку. В S15 отдельный toggle Web Push.

## Requirements

**User stories**:

- Как член/кандидат в PWA, я включаю push после объяснения.
- Как пользователь, я получаю push по матрице ТЗ §8 без ПДн в тексте.
- Как выходящий или приостановленный, я больше не получаю push на это устройство.

**Acceptance criteria**:

- **AC-1**: `GET /v1/push/vapid-public-key` (auth); `POST /v1/push/subscribe` body `{ endpoint, keys: { p256dh, auth } }`; `DELETE /v1/push/subscribe` body `{ endpoint }` или без body = revoke all for user. Soft-revoke via `revoked_at`.
- **AC-2**: `NotifyDispatch` inserts `channel=push` when user has active subscription and template is push-eligible (TZ §8). Text: generic «Новое уведомление клуба» or event title only (no names/contacts). Idempotent with same key as bot/in_app family + channel.
- **AC-3**: Prefs: `notificationPrefs.webPush` (default true). Reminders also respect `eventReminders`. System templates (application._, membership._, seat_offer.*) always attempt push if subscribed.
- **AC-4**: Logout calls DELETE subscribe + local unsubscribe (already partial). Membership suspend/terminate revokes all push rows for user.
- **AC-5**: PWA: P03 explain → then `Notification.requestPermission` + `pushManager.subscribe`; iOS guard (`display-mode: standalone` or `navigator.standalone`). S15 toggle. Custom SW handles `push` + `notificationclick`. Env `VAPID_*`. typecheck/depcruise green.

## Decision

**Chosen option**: `web-push` in `notifications`; VitePWA `injectManifest` with `src/sw.ts`. No new Nest module.

**Assumed**: VAPID keys in env; local empty keys → subscribe API returns 503, dispatch skips push.

**Implementation skills**: `nestjs-feature` · `telegram-miniapps` (PWA platform only)

## Build plan

1. [x] Env + PushSubscription store/service + HTTP → **AC-1**, **AC-4**
2. [x] NotifyDispatch push + eligibility domain → **AC-2**, **AC-3**
3. [x] Web SW + P03/S15 + i18n + tests → **AC-5**

## Consequences

**Positive**: P03/UC matrix closed; bot still primary.

**Negative / tradeoffs**: Needs HTTPS + installed PWA on iOS; local without VAPID keys skips push.

## Follow-up

- [ ] Feature 26: audit export of push delivery failures

## Rationale

See [rationale.md](./rationale.md).
