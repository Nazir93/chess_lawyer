# Verify: Media on events and announcements · spec 0080 · updated 2026-12-17

_Steps derived from spec 0080 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

- [ ] Admin A06: upload event cover → preview → clear → create/patch persists `coverFileId` (null clears) → AC-2
- [ ] Admin A10: upload announcement image → preview → clear on create/edit draft → AC-3, AC-5
- [ ] Mini App S08/S09: event with own cover shows event art; without cover shows venue cover → AC-4
- [ ] Attach missing / soft deleted / non-venue file id on event or announcement → 422 `file_invalid_cover` → AC-6

## Commands

- [ ] `pnpm --filter @lcc/server exec vitest run src/modules/events/domain/event-cover.test.ts src/modules/files/application/files.service.assert-venue.test.ts src/modules/content/application/content.service.test.ts src/modules/events/application/events.service.test.ts` → pass → AC-4, AC-5, AC-6
- [ ] `pnpm --filter @lcc/contracts exec vitest run src/create-event-body.test.ts src/announcement-body.test.ts` → pass → AC-2, AC-3
- [ ] Local DB: `\d events` / `\d announcements` show nullable `cover_file_id` / `image_file_id` FK SET NULL → AC-1
- [ ] `GET /v1/announcements/:id` includes `imageFileId` for published notice → AC-5

## Acceptance-criteria coverage

- AC-1 … covered by DB describe step
- AC-2 … covered by A06 UI + create-event-body contract test
- AC-3 … covered by A10 UI + announcement-body contract + content service tests
- AC-4 … covered by event-cover unit + S08/S09 UI + list coalesce
- AC-5 … covered by member detail/list + admin drafts keep image
- AC-6 … covered by assertVenueFile 422 + create reject tests
