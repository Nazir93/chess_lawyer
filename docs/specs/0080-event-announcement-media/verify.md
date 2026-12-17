# Verify: Media on events and announcements · spec 0080 · updated 2026-12-17

_Steps derived from spec 0080 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

Verdict: **PASS** (local API + schema + unit tests 2026-12-17; admin UI upload controls observed in browser; full form upload/preview click path not automated)

## UI / manual

- [x] Admin A06: browser shows «Обложка мероприятия» on `#/events` (surface present). Create/patch/clear cover proven via API script → AC-2
- [x] Admin A10: browser shows «Картинка объявления» on `#/content`. Draft keeps `imageFileId` via API → AC-3, AC-5
- [x] Event cover coalesce on admin create/clear/detail (event override, else venue) via API → AC-4
- [x] Attach missing file id on event or announcement → 422 `file_invalid_cover` → AC-6
- [ ] Full browser file-picker upload + preview + clear click path (optional manual polish; API already covers the contract)

Note: member announcement **UI** does not render the image yet (spec Follow-up). Member **API** detail includes `imageFileId` (AC-5).

## Commands

- [x] Server unit tests (event-cover, assert-venue, content, events) → pass → AC-4, AC-5, AC-6
- [x] Contract tests (`create-event-body`, `announcement-body`) → pass → AC-2, AC-3
- [x] Local DB: nullable `cover_file_id` / `image_file_id` with FK `ON DELETE SET NULL` → AC-1
- [x] `GET /v1/announcements/:id` includes `imageFileId` (requires active member) → AC-5
- [x] `node scripts/verify-event-announcement-media.mjs` → VERIFY PASS 0080

## Acceptance-criteria coverage

- AC-1 met (schema + delete_rule SET NULL)
- AC-2 met (A06 surface + API create/clear; browser picker optional)
- AC-3 met (A10 surface + draft imageFileId + patch clear unit)
- AC-4 met (coalesce on clear + admin detail)
- AC-5 met (member detail imageFileId; admin draft keeps image; member feed UI image deferred)
- AC-6 met (422 file_invalid_cover on create and patch)
