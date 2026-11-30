# Verify: my profile · spec 0020

## Commands

- [x] `vitest` visibility + policies (writeOwn, uploadAvatar) → passed → AC-3, AC-4
- [x] `tsc --noEmit` contracts/server/web/i18n → clean
- [x] `pnpm depcruise` → green

## Surfaces

- [x] Contracts `MyProfile` / `PatchMyProfile` / `PatchMySettings` → AC-1–AC-3
- [x] `GET/PATCH /v1/me/profile`, `PATCH /v1/me/settings` → AC-1–AC-3
- [x] `POST/DELETE /v1/me/avatar` + files avatar kind enabled → AC-4
- [x] Erasure status on GET profile; existing `POST /v1/me/erasure-request` → AC-5
- [x] Web S15 `ProfileScreen` + bottom nav + i18n → AC-6

## Live

- [x] Rebuilt `api` image; `GET /v1/me/profile` without cookie → **401** (route present) → AC-1
- [ ] Authenticated member edit/avatar/settings/erasure (needs DEV session over HTTPS `__Host-` cookie)

## AC coverage

AC-1…AC-6 met at unit/surface level. Authenticated live path optional until HTTPS local cookie.
