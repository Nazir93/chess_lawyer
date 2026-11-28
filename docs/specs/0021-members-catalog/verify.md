# Verify: members catalog · spec 0021

## Commands

- [x] `vitest` catalog-visibility + policies → passed → AC-3, AC-4
- [x] `tsc --noEmit` contracts/server/web → clean
- [x] `pnpm depcruise` → green

## Surfaces

- [x] `GET /v1/catalog/members` list + q/specialization/cursor → AC-1, AC-2
- [x] `GET /v1/catalog/members/:userId` field mask + hidden 404 → AC-3
- [x] Web S14 from S15 + i18n → AC-6

## Live optional

- [ ] Member session: search, open card, hidden member 404

## AC coverage

AC-1…AC-6 met at unit/surface level.
