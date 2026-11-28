# Review, feat/web-push (feature 26 · spec 0030 only), 2026-11-28

**Reviewed by**: claude-opus-5.5 (author on a different model)
**Scope**: 33 files (feature 26 subset), uncommitted
**Verdict**: Changes requested

## Summary

The change adds the A11 surface (append-only audit read with compound cursor, global admin role grant/revoke with a last-superadmin lock, BR list/PATCH with audit, erasure fulfill with anonymization through a membership port) and the Q20 member CSV export through an `admin` facade. Server RBAC is right throughout (every new route is superadmin-only via `MatrixPolicy`, `erasureFulfill` also checks `client === "admin"`), `Cache-Control: no-store` is present, and the module-cycle problem is solved cleanly with the `@Global` `HomeModule` port binding. The main problems: `admin` writes directly to the `access`-owned `roles` table; post-commit erasure failures are silently swallowed even though the spec says to log them; the Journal UI has no filters (AC-1); and the spec's own critical-test scenarios (cursor ties, last-superadmin concurrency, BR PATCH) have no automated tests.

## Major

### 🟠 `admin` module writes the `access`-owned `roles` table and reads `users` directly, `apps/server/src/modules/admin/application/admin-roles.service.ts:37-59`

**Problem**: `AdminRolesService.assign` opens its own transaction, does `tx.select().from(users)` and `tx.insert(roles)` from the `admin` module. `RoleGrantService.insertGlobalAdmin` (`access/application/role-grant.service.ts:172-235`) already implements the same thing (user check, existing check, insert) but is never called, so it is dead code. The idempotency check also lists _all_ global admins outside the transaction (`admin-roles.service.ts:29-36`) instead of doing a keyed lookup.
**Why it matters**: AGENTS.md says "Модуль пишет только в свои таблицы; чужие данные через публичный API модуля". The role grant logic now lives in two places, and depcruise can't catch it because the import goes through `db/schema`, not through a module path.
**Suggested fix**: Move the insert behind `access`. One option is `RoleGrantService.insertGlobalAdminInTx(input, tx)` returning `{ created, record }`, with `admin` passing its tx so `ROLE_ASSIGN` stays in the same transaction. Then delete the duplicate in `admin`, or delete the unused `insertGlobalAdmin`/`findGlobalAdminById`.

### 🟠 Post-commit avatar delete and session revoke fail silently, `apps/server/src/modules/profiles/application/erasure-fulfill.service.ts:256-267`

**Problem**: Both post-commit steps use an empty `catch {}` with only a comment. AC-5 says: "failure → log, leave request `done`, follow-up purge" and "failure → log + retryable ops note".
**Why it matters**: If `signOutEverywhere` fails, the erased user keeps live sessions and nothing records it. If `softDelete` fails, the avatar file (PII) stays in storage with no trace. In both cases the request already shows `done`, so nobody will look again. This is a 152-ФЗ compliance path.
**Suggested fix**: Inject a `Logger` and log a structured warning with the erasure id, user id, step and error. Ideally also write an audit/outbox marker (for example `ERASURE_POSTCOMMIT_FAILED`) so ops can find and retry it.

### 🟠 A11 Journal has no filters (AC-1 unmet in UI), `apps/admin/src/features/audit/AuditSettingsPage.tsx:111-128`

**Problem**: AC-1 requires an "Admin UI A11 tab «Журнал» with filters + load more". The tab only renders rows and a «Ещё» button. There are no inputs for `actorId`/`entityType`/`entityId` and no `action` select from `AuditActions`, and `listAudit` (`audit/api.ts:31-42`) only forwards `action`. Rows also omit `actorId` and `reason`, so the journal can't answer "who did this".
**Why it matters**: Filtering the journal is the main superadmin user story for this feature. The API supports it but the UI can't use it. `verify.md` marks AC-1 as "API met" and leaves the UI unchecked, so this gap isn't tracked.
**Suggested fix**: Add the filter form (an action `<select>` sourced from the contract/i18n, plus UUID inputs), reset the cursor when filters change, and show actor and reason per row.

### 🟠 Spec's critical-test scenarios lack automated coverage, `apps/server/src/modules/settings/application/settings.service.ts:61-122`, `apps/server/src/modules/audit/http/audit.controller.ts:50-87`, `apps/server/src/modules/access/application/role-grant.service.ts:237-289`

**Problem**: The spec's "Critical tests" table lists audit cursor ties, last-superadmin DELETE 409 under concurrency, PATCH BR14 with new and old `dueAt`, and the 403 matrix. None of these has a vitest test. `SettingsService.patch` (404 / 422 / audit with `oldValue`), the audit cursor encode/decode, and `deleteGlobalAdminInTx` (lock, 404 for organizer rows, last-superadmin) are untested branching logic. The only coverage is the one-off `scripts/verify-audit-settings-export.mjs`, which does not run in CI.
**Why it matters**: AGENTS.md requires test-first for RBAC logic, and the last-superadmin lock is the safeguard against locking everyone out of the admin. A regression there would not be caught.
**Suggested fix**: Hand off to `/test`. Add unit tests for `SettingsService.patch` and for the cursor helpers (extract them to a small pure function). Add a live-DB test (like `applications.live.test.ts`) for the concurrent last-superadmin revoke and the cursor-tie ordering.

## Minor

### 🟡 A04 export button is not gated by superadmin, and verify.md says it is, `apps/admin/src/features/members/MembersPage.tsx:180-191`

**Problem**: The button renders for every admin. `verify.md` line 8 says "code gated by `isSuperadmin`", but nothing in `MembersPage` does that. The server still returns 403, so this is not a security hole.
**Suggested fix**: Pass `superadmin` from `AdminShell` (where `isSuperadmin` already exists) into `MembersPage` and hide the button. Correct `verify.md`.

### 🟡 Non-UUID query and path params cause 500 instead of 4xx, `apps/server/src/modules/audit/http/audit.controller.ts:45-66`, `admin-roles.controller.ts:100`, `profiles/http/erasure.controller.ts:41`

**Problem**: `actorId` filters a `uuid` column, and the cursor's `id` part is compared to `audit_logs.id` (uuid). Both `DELETE /roles/:roleId` and `PATCH /erasure-requests/:id` pass raw strings into uuid columns. A malformed value makes Postgres throw `invalid input syntax for type uuid`, which surfaces as a 500.
**Suggested fix**: Validate with `z.string().uuid()`: return 422 for query and cursor, and 404 for path ids. Decoding the cursor should also validate its UUID part.

### 🟡 Role assign body parse throws a raw ZodError, `apps/server/src/modules/admin/http/admin-roles.controller.ts:70`

**Problem**: `AssignAdminRoleBodySchema.parse(raw)` throws `ZodError`. The server has no global Zod exception filter (I found no `@Catch`/`APP_FILTER`), so a bad body likely returns 500. The sibling settings and erasure controllers use `safeParse` and return 422.
**Suggested fix**: Use `safeParse` and throw `UnprocessableEntityException` the same way the sibling controllers do.

### 🟡 Concurrent identical role assign returns 500 instead of idempotent 200, `apps/server/src/modules/admin/application/admin-roles.service.ts:29-59`

**Problem**: The existence check runs outside the transaction. Two simultaneous POSTs both reach the insert, and `roles_global_uidx` rejects the second with a unique violation, which becomes a 500.
**Suggested fix**: Use `insert … on conflict do nothing returning`, and fall back to selecting the existing row when nothing was returned. This fits naturally with the move into `access` from the first Major finding.

### 🟡 `code in brValueSchemas` accepts prototype keys, `apps/server/src/modules/settings/application/settings.service.ts:62`

**Problem**: `"toString" in brValueSchemas` is `true`. `parseBusinessRuleValue` then calls `.parse` on `Object.prototype.toString`, which throws `TypeError`, so the response is 500 instead of 404.
**Suggested fix**: Use `Object.hasOwn(brValueSchemas, code)`, or check membership in a `z.enum` of codes.

### 🟡 Erasure `done` reads the admin-role gate and the avatar outside the transaction, `apps/server/src/modules/profiles/application/erasure-fulfill.service.ts:180-198`

**Problem**: `userHasGlobalAdminRole` and the avatar lookup run before `db.transaction`. A role granted in between would let an admin get erased. An avatar uploaded in between ends up with its reference nulled but is never soft-deleted.
**Suggested fix**: Run both reads inside the transaction, with `FOR UPDATE` on the profile row and a role check through a tx-aware `RoleGrantService` method.

### 🟡 Unbound port fails with 409, not 5xx, `apps/server/src/modules/profiles/application/erasure-fulfill.service.ts:186-191`

**Problem**: The spec says "Port unbound → fulfill fails closed (5xx)". The code throws `ConflictException`, which tells the client the request itself is in conflict. The test at `erasure-fulfill.service.test.ts:200-205` locks in that 409.
**Suggested fix**: Throw `InternalServerErrorException` (or `ServiceUnavailable`) and update the test.

### 🟡 N+1 lookups in the erasure list, `apps/server/src/modules/profiles/application/erasure-fulfill.service.ts:49-51`

**Problem**: `findNumberByUserId` runs once per row in a loop.
**Suggested fix**: Add a bulk `findNumbersByUserIds(userIds)` to the port.

### 🟡 Export orders membership number as text, `apps/server/src/modules/membership/infra/membership.store.ts:90-95`

**Problem**: `orderBy(asc(memberships.number))` sorts strings. Once numbers exceed the BR13 `pad` width (`LCC-10000` sorts before `LCC-9999`), or if the prefix changes through the new BR PATCH UI, the order is no longer "by number". BR13 is now editable from this very feature.
**Suggested fix**: Order by the sequence-derived value (`created_at, id`, or a stored numeric seq) rather than the formatted string.

### 🟡 A11 UI gaps against AC-2, AC-3 and AC-6, `apps/admin/src/features/audit/AuditSettingsPage.tsx:144-162,190-206,41-44`

**Problem**:

- The Roles tab only accepts a pasted UUID; there is no picker from `GET /v1/admin/members`.
- Settings shows raw `BR14` codes and JSON, with no i18n labels or help text and no «Хранение» block.
- A 403 shows the generic `auditLoadError`, not an access-denied page.
- The `admin`/`superadmin` option labels and erasure `status` values are hardcoded English and bypass `packages/i18n`.
- The roles list has no confirm on revoke.

**Suggested fix**: Add the member picker, BR label keys, a 403-specific message, and i18n keys for roles and statuses.

### 🟡 Erasure tests assert too little, `apps/server/src/modules/profiles/application/erasure-fulfill.service.test.ts:119-129,131-198`

**Problem**: The "rejects without anonymizing" test never asserts that `profiles` was _not_ updated; it only checks that a transaction and an audit write happened. The `done` test's `updateSet` assertions sit inside a conditional, so they would silently pass if the profile update were never issued. It also never checks `notificationPrefs: {}`, the cleared text fields, or the `ERASURE_STATUS` audit.
**Suggested fix**: Capture every `tx.update` target and payload, then assert on them explicitly.

## Nits

- ⚪ `apps/server/src/modules/admin/application/members-export.service.ts:66`: `entityId: "batch"` deviates from spec AC-4 (`null`). Either widen `AuditWriter.entityId` to `string | null` (the column is nullable) or record the deviation as Assumed in the spec.
- ⚪ `apps/server/src/modules/admin/http/admin-members-export.controller.ts:15`: POST returns Nest's default 201. Add `@HttpCode(200)` since nothing is created.
- ⚪ `apps/server/src/modules/admin/application/members-export.service.ts:8-15,60`: RFC 4180 uses CRLF line endings, and OWASP CSV-injection guidance also covers a leading `\t` and `\r`.
- ⚪ `apps/admin/src/features/audit/api.ts:94-95`: `URL.revokeObjectURL` runs synchronously after `a.click()`, which can cancel the download in some browsers. Defer it with `setTimeout`.
- ⚪ `apps/server/src/modules/settings/application/settings.service.ts:83-120`: the `oldValue` read has no `FOR UPDATE`, so two concurrent PATCHes can both log the same `oldValue`.

## Strengths

- Last-superadmin protection is done properly. It locks every global superadmin row with `FOR UPDATE` before counting, returns 404 for organizer and non-global rows, and revokes sessions after commit.
- The cycle-free design holds up. Export orchestration lives in `admin`, and `MEMBERSHIP_ERASURE_PORT` is bound through the `@Global` `HomeModule`, so neither `profiles → membership` nor `membership ↔ rating/events` exists. `skipMemberNotify` is honored in the outbox consumer while chat kick, push revoke and registration cancel still run.
- Erasure transitions use conditional `UPDATE … WHERE status IN (…) RETURNING`. `dueAt` now comes from BR14 in settings instead of a hardcoded 30, and `getBusinessRule` reads the DB on every call.

## Test coverage

There are 31 passing unit tests across `members-export`, `admin-roles`, `erasure-fulfill` and `policies`.

- **Covered**: CSV header, BOM, injection prefix and empty rating; idempotent assign and revoke calling `revokeAll`; erasure reject-reason validation, admin-target refusal, terminal 409, port-unbound and BR14 `dueAt`; and the `erasure.fulfill` superadmin-only policy.
- **Not covered by automated tests**: `SettingsService.listAll`/`patch`, audit cursor ordering and ties, `deleteGlobalAdminInTx` (lock, last-superadmin, organizer 404), controller-level 403s and `Cache-Control`, `terminateForErasure`, `status_changed_at` maintenance, and `countAttendedByMemberIds`/`listCurrentByMemberIds`.

These paths are exercised only by `scripts/verify-audit-settings-export.mjs` against a running stack, which does not run in CI. The erasure tests are heavily mocked and have weak negative assertions (see the Minor finding above).
