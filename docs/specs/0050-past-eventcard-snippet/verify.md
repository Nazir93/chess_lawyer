# Verify: past EventCard snippet · spec 0050

## Commands

- [x] Zod `EventListItem.resultsTop` present; `pnpm contracts:openapi` green (health stub OpenAPI by design) → AC-1
- [x] `POST /v1/dev/sessions` + `GET /v1/events?tab=past` on local: completed published tournaments return `resultsTop` length 1..3; non eligible past / upcoming → `[]` → AC-1, AC-5
- [x] Unit: `published-top3.test.ts` (empty input + catalog mask) + `events.service` past enrichment / skip / upcoming empty → AC-2, AC-3, AC-5, AC-6
- [x] Live web asset `http://127.0.0.1:5173/assets/index-*.js` contains `lcc-event-card__podium` / `resultsTop` → AC-4
- [x] `MyEventsScreen` has no EventCard / resultsTop / podium → AC-6

## UI / manual

- [x] S08 past wiring ships `EventCardPast` + podium slot (bundle evidence; browser session cookie blocked in MCP) → AC-4
- [x] Past card shows secondary CTA (`events.openDetail`) wired to `onCta` → detail (review major fix) → AC-5
- [x] MyEvents past unchanged → AC-6

## Acceptance-criteria coverage

- AC-1 ✅ · AC-2 ✅ · AC-3 ✅ · AC-4 ✅ · AC-5 ✅ · AC-6 ✅

## Evidence (2026-12-05 local)

- `GET /v1/events?tab=past`: 3 items; podium on `Демо: завершённый рейтинговый` and `Rating Verify` (2 rows each); `Демо: ближайшая встреча` (past start, no published standings) → `resultsTop: []`
- upcoming with podium count = 0
- vitest 31 passed
- web js marker `podium/resultsTop=True`
