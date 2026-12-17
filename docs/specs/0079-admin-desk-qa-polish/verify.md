# Verify: 0079 Admin desk QA polish

Date: 2026-12-17
Verdict: **PASS** (local UI + API + unit tests)

## Commands

- [x] `pnpm --filter @lcc/admin test` → 35/35 incl. audit-labels + template-titles → AC-2, AC-4
- [x] `pnpm --filter @lcc/server exec vitest run src/modules/audit/domain/actor-label.test.ts` → 3/3 → AC-1
- [x] Local `GET /v1/admin/audit` → 200, sample `actorLabel: "Игорь Северный"` → AC-1

## UI / manual

- [x] `#/audit` Journal loads without «Применить»; rows visible; empty not shown while loading → AC-3
- [x] Row: «Посадка с листа ожидания · Записи» + actor «Игорь Северный» (not UUID primary) → AC-1, AC-2
- [x] `#/audit/settings` backup note without «фича 27» → AC-4
- [x] `#/content` Templates: «Заявка отправлена» primary, `application.submitted` muted → AC-4
- [x] Broadcast `.row-actions` computed `gap: 10.5px` (= `0.75rem` at 14px root) → AC-5

## Acceptance-criteria coverage

- **AC-1** met
- **AC-2** met
- **AC-3** met
- **AC-4** met
- **AC-5** met
