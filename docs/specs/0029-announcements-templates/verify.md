# Verify: объявления и шаблоны · spec 0029 · updated 2026-11-28

_Steps derived from spec 0029 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

- [ ] Admin → Контент → create draft → publish → member home shows up to 3 announcements → AC-1, AC-2 _(API covered; UI needs Telegram Login / local Vite)_
- [ ] Member feed `/announcements` and detail open; unpublish removes from home/feed (404 “gone” on old link) → AC-2 _(API covered)_
- [ ] Republish without confirm notify does not re-fan-out; with notify does → AC-3 _(API: silent republish covered)_
- [ ] Admin Templates: edit body, save; unwired keys show badge → AC-4, AC-6 _(API patch covered; UI blocked)_
- [ ] Admin Broadcast: preview estimate → send with reason/note → confirm → AC-5, AC-6 _(API covered; UI blocked)_
- [ ] Organizer session: no Контент nav → AC-6 _(API: organizer 403 on announcements; nav UI blocked)_

## Commands

- [x] `pnpm --filter @lcc/server exec tsc --noEmit` → pass → AC-6
- [x] `pnpm depcruise` → no violations → AC-6
- [x] `pnpm contracts:openapi` → up to date → AC-6
- [x] Publish announcement (admin API) → outbox `announcement.published` then drain → in_app for active members → AC-3 _(script: fan-out notifications 2)_
- [x] `GET /v1/announcements` as member never returns draft/unpublished → AC-2
- [x] Template PATCH then delivery uses new body; absent row uses DEFAULT_TEMPLATES → AC-4 _(PATCH 200; seed/fallback via MessageTemplatesService)_
- [x] `POST /v1/admin/broadcasts` without reason → reject; same Idempotency-Key + body → replay 200 → AC-5 _(reject is 400 BadRequest, not 422)_
- [ ] Member suspended after publish before consume → not notified → AC-3, AC-5 _(not exercised this run)_

## Acceptance-criteria coverage

- AC-1 … admin CRUD/publish/unpublish/audit · AC-2 … member list/detail/home/preview · AC-3 … outbox fan-out/matrix/deep link · AC-4 … templates registry · AC-5 … broadcast preview/idempotency/audit · AC-6 … Admin A10 + Web + OpenAPI (API + organizer 403; browser UI blocked)

## Evidence (2026-11-28)

- Ran: `node scripts/verify-announcements.mjs` against `http://127.0.0.1:3001` → `VERIFY PASS spec 0029`
- Ran: `node scripts/verify-announcements-organizer.mjs` → organizer `403`
- Schema: `unpublished_at`/`updated_at`/`message_templates` live on Postgres `:5433`
