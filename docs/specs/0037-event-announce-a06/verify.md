# Verify: event announce A06 · spec 0037

## API

- [x] `POST /v1/admin/events/:id/announce` + Idempotency-Key → 200 on published → AC-1, AC-2
- [x] Replay same Idempotency-Key → 200, no second blast (idempotent claim) → AC-2
- [x] `event.announce` wired:true in templates registry test → AC-3

## UI

- [ ] A06 shows «Разослать анонс» on published/registration_closed (spot check after admin image rebuild) → AC-5

## Commands

- [x] events.service announce tests → AC-1, AC-2
- [x] message-templates wired test → AC-3
- [x] `pnpm --filter @lcc/server typecheck` + admin typecheck + depcruise → AC-5
