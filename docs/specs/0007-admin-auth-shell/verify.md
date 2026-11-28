# 0007 Verify checklist

## Commands / tests

- [x] TOTP verify + backup code consume → AC-2, AC-8 (`auth/domain/*.test.ts`)
- [x] Admin login without role → 403 `admin_forbidden` → AC-1
- [x] Enroll → verify → `__Host-lcc_admin` Strict + `Max-Age=28800` (BR06 8h) → AC-3, AC-7
- [x] `/v1/admin/session` with app cookie → 401/403 → AC-4
- [x] Wrong TOTP → `mfa_invalid` → AC-5
- [x] Admin login replay → 401 `login_replay` → AC-1/AC-5
- [x] typecheck server + admin; `pnpm depcruise` green → AC-8
- [x] Live: `admin-auth.live.test.ts` (3/3) against API :3001

## Manual

- [ ] Admin SPA: Login Widget → MFA → shell nav (needs `VITE_TELEGRAM_BOT_USERNAME`)
- [ ] Logout returns to login
- [x] noindex on admin (`apps/admin/index.html`)
