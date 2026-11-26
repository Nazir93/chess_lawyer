# Verify: модель данных · spec 0002 · updated 2026-11-26

_Steps derived from spec 0002 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## Commands

- [x] `pnpm --filter @lcc/server db:migrate` on empty/local Postgres → exits 0 → AC-1, AC-8
- [x] `docker exec … psql -c "\dt"` → 29 tables including `users`, `member_ratings`, `games_results`, `business_rules`, `outbox_messages` → AC-1, AC-6
- [x] `select count(*) from business_rules` → 16 → AC-7
- [x] `pnpm --filter @lcc/server typecheck` → exit 0 → AC-8
- [x] `DATABASE_URL=… pnpm --filter @lcc/server test` → live schema test green → AC-1, AC-7
- [x] Insert duplicate `users.telegram_id` → unique violation → AC-2
- [x] Confirm `memberships` has no `lcc_rating` column; `member_ratings` exists → AC-4, AC-6

## Acceptance-criteria coverage

- AC-1 migrate + `\dt` · AC-2 unique probe · AC-3 enums in migration SQL · AC-4 member_ratings / games_results columns · AC-5 erasure matrix in spec (job later) · AC-6 ownership files · AC-7 seed count · AC-8 typecheck + forward migrate
