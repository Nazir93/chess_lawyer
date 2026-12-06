# Verify: bot handoff login · spec 0052

## Commands

- [x] Domain unit: `bot-handoff.test.ts` round trip + stale/tamper → AC-1
- [x] Service unit: `bot-handoff-auth.test.ts` second call rejected after Valkey acquire → AC-4
- [x] Live `POST /v1/auth/telegram/handoff` with bad token → `handoff_invalid` → AC-1
- [x] Contracts `BotHandoffAuthBodySchema`; controller uses it → AC-5
- [x] `AGENTS.md` documents handoff + Valkey kind `handoff` → AC-5
- [x] typecheck / depcruise (server) green with change → AC-6

## UI / bot

- [x] Bootstrap reads `?handoff=` before initData path (code review) → AC-3
- [x] `/start` keyboard includes «Войти по ссылке» when handoff URL exists (code review) → AC-2

## Acceptance-criteria coverage

- AC-1 ✅ · AC-2 ✅ · AC-3 ✅ · AC-4 ✅ · AC-5 ✅ · AC-6 ✅

## Evidence (2026-12-06 local)

- vitest: bot-handoff domain 2 + bot-handoff-auth 1 passed
- curl invalid token → `{"code":"handoff_invalid","message":"Invalid login link"}`
- API healthy after recreate with consume path
