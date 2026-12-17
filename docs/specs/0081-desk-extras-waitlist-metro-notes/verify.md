# Verify: 0081 Desk extras (waitlist promote, metro, notes)

Date: 2026-12-17
Verdict: **PASS** (staging API + local UI; review-fix re-verify PASS). Staging MFA still blocks password browser login; API exercised with minted admin session on VPS; UI on local `http://127.0.0.1:5174` via DEV session.

## Commands

- [x] Staging schema: `venues.metro`, `memberships.admin_note` present; no dues tables/columns → AC-3, AC-4, AC-5
- [x] Staging `infra/scripts/staging-desk-extras-verify.sh` → `VERDICT=PASS` (promote 200 → `registered|null`, `seat_offers=0`, metro `Третьяковская`, note `verify note 0081`, audit `REGISTRATION_PROMOTE,VENUE_UPDATE,MEMBERSHIP_NOTE`) → AC-1, AC-3, AC-4, AC-5
- [x] Local API promote (DEV session) → 200 `status=registered` → AC-1, AC-5
- [x] Local UI `#/events/01a2235f-491a-7376-bb19-5245e21ac4bd` → button «Посадить»; after click waitlist empty («Лист ожидания пуст»); DB `registered` + `seat_offers=0` → AC-2, AC-5
- [x] Local UI `#/venues` list shows metro (`Арбатская · …`) → AC-3
- [x] Local `infra/scripts/local-promote-offer-verify.mjs` after review fix: waitlisted while offer → 409 `event_full`; promote offered → 200 + offer `expired`; waitlisted after → 409; waitlist ticket densified to 1 → AC-1, AC-5

## UI / manual

- [x] Check in waitlist «Посадить» when seat free; refresh after promote → AC-2
- [x] Venue list/form metro → AC-3
- [x] Member dossier note via API GET/PATCH (staging + local) → AC-4

## Acceptance-criteria coverage

- **AC-1** met: staging + local `POST …/promote` → 200, status registered, waitlistPosition null, audit `REGISTRATION_PROMOTE`
- **AC-2** met: local check in panel button «Посадить»; after success «Лист ожидания пуст»
- **AC-3** met: column + PATCH + UI list shows metro
- **AC-4** met: column + PATCH `/note` + GET dossier returns `adminNote`
- **AC-5** met: no dues schema; promote creates no `seat_offers` row

## Evidence notes

- Staging script: `/tmp/staging-desk-extras-verify.sh` on VPS (repo copy `infra/scripts/staging-desk-extras-verify.sh`)
- Local admin: Docker `lcc-local-admin-1` :5174; DEV `POST /v1/dev/sessions` `{ telegramId: 9000000001, client: "admin" }` via nginx `/v1/` proxy
