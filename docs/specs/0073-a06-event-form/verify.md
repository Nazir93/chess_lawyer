# Verify: A06 event form · spec 0073 · feature 74

Date: 2026-12-14 (local DEV_SESSION + rebuilt `lcc-local-api`)

## Commands / API

- [x] `CreateEventBodySchema` unit → privacy ack required → **AC-2**
- [x] `POST /v1/admin/events` without `privacyPolicyAck` → `400 event_invalid_body` → **AC-2**
- [x] `POST /v1/admin/events` with `privacyPolicyAck: true` → `201` → **AC-2**

## UI / manual

- [ ] A06 form venue preview / locked unrated / privacy checkbox in browser (needs admin cookie in browser; Telegram Login or DEV_SESSION jar in browser) → **AC-1**, **AC-3**, **AC-4**

## Acceptance-criteria coverage

- AC-2 met (API + contracts). AC-1/3/4 UI still open until admin browser session.
