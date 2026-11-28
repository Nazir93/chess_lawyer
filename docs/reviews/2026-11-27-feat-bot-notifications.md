# Review: feature 11 bot and application notifications

**Date**: 2026-11-27
**Branch**: `feat/bot-notifications`
**Spec**: [0011](../specs/0011-bot-application-notifications/index.md)

**Verdict**: Approve for Tracer Bullet (unit + webhook 401 probe green)

## Notes

- Secret header enforced; empty secret rejects all calls (local safe default).
- Outbox poller on worker and local api; staging/prod worker-only.
- Full Telegram e2e (setWebhook + real /start) needs `TELEGRAM_WEBHOOK_URL` + tunnel.

## Follow-up

- Thicker live suite with mocked Bot API
- Admin alerts (TZ §8) and S16 UI (feature 32)
