# Verify: home/list registration + hostName · spec 0043

## Commands

- [x] `pnpm --filter @lcc/server exec vitest run src/modules/events/domain/host-name.test.ts src/modules/events/application/events.service.test.ts` → pass
- [x] `pnpm --filter @lcc/web exec vitest run src/features/events/event-card-cta.test.ts` → pass
- [x] `pnpm --filter @lcc/web typecheck` / `pnpm --filter @lcc/server typecheck` → clean
- [x] `pnpm depcruise` → clean
- [x] `pnpm contracts:openapi` → up to date

## UI / live (local Docker, rebuild server dist + api/web)

- [x] `GET /v1/home` nextEvent keys include `status`, `cutoffAt`, `hostName`, `myRegistration` → AC-1, AC-2
- [x] Home card unregistered → «Записаться» → AC-4
- [x] After `POST /register` → home/list `myRegistration.status=registered`; Home CTA «Открыть» → AC-4, AC-3
- [x] `hostName` null when no organizers (demo) → AC-5 empty path

## Acceptance-criteria coverage

| AC   | Verdict                             |
| ---- | ----------------------------------- |
| AC-1 | PASS                                |
| AC-2 | PASS                                |
| AC-3 | PASS (list + member enrichment)     |
| AC-4 | PASS (live CTA flip)                |
| AC-5 | PASS (null host; unit pickHostName) |
| AC-6 | PASS                                |

**Overall:** PASS
