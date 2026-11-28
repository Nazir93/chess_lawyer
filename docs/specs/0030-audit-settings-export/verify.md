# Verify: аудит, настройки и экспорт · spec 0030 · updated 2026-11-28

_Steps derived from spec 0030 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

- [ ] Admin A11 tabs Journal | Roles | Settings | Erasure render; nav «Аудит»/«Настройки» for superadmin only → AC-6 _(Journal filters + actor/reason shipped; browser blocked: no Telegram Login / admin image stale)_
- [ ] A04 export button visible only for superadmin → AC-4, AC-6 _(MembersPage gated by `superadmin` prop; UI blocked)_
- [ ] Non-superadmin direct URL → i18n error page → AC-6 _(API 403 + `admin.auditForbidden`; UI blocked)_

## Commands

- [x] `pnpm --filter @lcc/server exec tsc --noEmit` → pass → AC-6
- [x] `pnpm depcruise` → no violations → AC-6
- [x] `pnpm contracts:openapi` → up to date → AC-6
- [x] Schema: `memberships.status_changed_at` NOT NULL live → AC-4
- [x] `GET /v1/admin/audit` filters, cursor, `Cache-Control: no-store`, `AUDIT_READ` metadata `{limit,count}` only; invalid limit 422; non-superadmin 403 → AC-1
- [x] Roles list/grant idempotent 200 / new 201 / last_superadmin DELETE 409 / revoke → AC-2
- [x] Settings GET/PATCH BR14; `SETTINGS_UPDATE` audit; no-store → AC-3
- [x] `POST /v1/admin/members/export` CSV columns + BOM + MEMBER_EXPORT; non-superadmin 403 → AC-4 _(@HttpCode(200); BOM on the wire)_
- [x] Erasure list/reject reason 422/reject no anonymize/done anonymize+terminate/done twice 409/admin target 409; non-superadmin 403 → AC-5

## Acceptance-criteria coverage

- AC-1 … audit read (API met; Journal filters in code) · AC-2 … admin roles (API met; insert via access) · AC-3 … settings/BR (API + unit tests) · AC-4 … member CSV (API met) · AC-5 … erasure fulfill (API met; post-commit logged) · AC-6 … admin shell + tooling (tooling met; browser UI blocked)

## Evidence (2026-11-28)

- Ran: `node scripts/verify-audit-settings-export.mjs` against `http://127.0.0.1:3001` → `VERIFY PASS spec 0030`
- Ran: vitest (export/roles/erasure/settings/cursor/policies) → 37 passed
- Ran: `pnpm --filter @lcc/server exec tsc --noEmit` → pass
- Ran: `pnpm depcruise` → ✔ no dependency violations
- Ran: `pnpm contracts:openapi` → openapi.json up to date
- Schema: `status_changed_at` timestamptz NOT NULL on Postgres `:5433`
- Review follow-ups applied: roles insert via `RoleGrantService.insertGlobalAdminInTx`, Journal filters, post-commit Logger, Settings/cursor tests, export `@HttpCode(200)`, A04 superadmin gate
