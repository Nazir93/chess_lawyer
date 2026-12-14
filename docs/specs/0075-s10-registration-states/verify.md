# Verify: S10 registration states · spec 0075 · feature 76

Date: 2026-12-14

## Commands

- [x] `offer-accept-error` + `registrationPanelKind` unit → **AC-1**, **AC-3**
- [x] i18n S10 keys present (`registerConfirmed`, `waitlistConfirmed`, `offerExpired`) → **AC-1**, **AC-3**
- [x] Member DEV_SESSION `GET /v1/home` + `GET /v1/events` → 200 → **AC-4** stack alive

## UI / manual

- [ ] Live registered / waitlist / offer dock on staging Telegram → **AC-2** (follow-up when login available)

## Acceptance-criteria coverage

- AC-1/3/4 logic proven. AC-2 live dock deferred to Telegram session.
