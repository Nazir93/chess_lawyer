# Verify: bot /start card and cancel · spec 0077 · feature 78

Date: 2026-12-14

## Commands

- [x] `cancel-template.test.ts` → reason placeholders render → **AC** cancel template
- [x] Admin `GET /v1/admin/message-templates` includes cancel-related body → 200
- [x] Telegram webhook unit coverage for /start text card (merged with PR #33)

## UI / manual

- [ ] Live `/start` in staging bot chat
