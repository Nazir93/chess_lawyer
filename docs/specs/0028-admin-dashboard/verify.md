# Verify: admin dashboard · spec 0028

## Commands

- [x] `pnpm --filter @lcc/server db:migrate` seeds BR18 `{ days: 3 }` → AC-5
- [x] `node scripts/verify-admin-dashboard.mjs` against API `:3001` (DEV session admin) → AC-1, AC-3, AC-5
- [x] Same script: organizer-only session → `kpis: null`, no application/lead actions → AC-4
- [x] Same script: BR18 temporarily renamed → `503 dashboard_unavailable`; `GET /v1/admin/session` still 200 → AC-5, AC-6 (session)
- [x] `Cache-Control: no-store` on dashboard response → AC-1
- [ ] Admin UI default «Дашборд» after login (Telegram Login / MFA) → AC-6

## Acceptance criteria coverage

- AC-1 met (API live)
- AC-2 met via unit tests (sort/stale kinds); live queue showed `lead_new` items
- AC-3 met (KPI counts matched SQL for active members and applications in review)
- AC-4 met (API live organizer payload)
- AC-5 met (BR18 seed + 503)
- AC-6 partial: session survives 503 (live); interactive UI after Telegram login blocked (`VITE_TELEGRAM_BOT_USERNAME` unset on local admin)
