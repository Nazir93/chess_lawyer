# Review, feat/admin-birzha-shell (spec 0079 admin desk QA polish), 2026-12-17

**Reviewed by**: Claude Opus 5.5 (author on Grok Build agent, model not recorded)
**Scope**: 20 files: 3 uncommitted docs (`docs/scope/pilot.md`, `docs/specs/0079-admin-desk-qa-polish.md`, new `docs/specs/0079-admin-desk-qa-polish/verify.md`) plus the 17 files of implementation commit `d68e23a` already on the branch
**Verdict**: Changes requested

## Summary

0079 adds a server-resolved `actorLabel` to `GET /v1/admin/audit`, Russian labels for audit entity types and message templates, a loading state for the journal, cleaner BR04/BR07/BR14 and backup-note copy, and a global `.row-actions` gap for the broadcast buttons. The UI and copy work is small, readable, and matches AC-2, AC-4 and AC-5. Targeted tests pass (server audit 11/11, admin audit + content 9/9). Two things hold the merge back. First, the new actor-label join in the controller has no test, and the existing controller test harness cannot exercise it. Second, the same commit ships an unguarded staging cleanup SQL script that terminates memberships and deletes admin roles without audit, which the spec explicitly places outside this feature. The uncommitted docs changes are accurate, apart from the spec status (see Nits).

## Major

### 🟠 Actor-label enrichment is untested, and the current test harness cannot reach it, `apps/server/src/modules/audit/http/audit.controller.ts:103`

**Problem**: Lines 103–150 are the new branching logic: dedupe `actorId`s, skip when there are none, run two parallel `inArray` lookups, merge them through `pickActorLabel`, and return `null` for system rows (`actorId = null`). Only the pure `pickActorLabel` has tests. `audit.controller.test.ts:5-13` mocks `select → from → where → orderBy → limit` and returns `[]` rows, so the enrichment branch never runs. If it did, `await …where(...)` would resolve to `{ orderBy }` instead of an array and `.map` would throw. No test checks that each item carries `actorLabel` or that the response still matches `AuditLogItemSchema`.
**Why it matters**: The project has tests configured, and this is the core of AC-1. The joins in the http layer can regress unnoticed: a wrong key, `actorLabel` dropped from the item mapper, or a missing null guard for system rows. The only evidence today is one manual curl in `verify.md`.
**Suggested fix**: Extend the controller test so the mock returns two or three audit rows: one actor with a profile, one with only a membership, and one with a null `actorId`. Make the second `select` chain resolve to profile and membership rows. Assert the resulting `actorLabel` values and `AuditLogListResponseSchema.parse(result)`. A cleaner option is to move the lookup into an audit `infra` store or read function with its own test (see the Minor on layering).

### 🟠 Out-of-scope, unguarded cleanup SQL bypasses audit and module services, `infra/scripts/staging-prelaunch-cleanup.sql:7`

**Problem**: The 0079 commit adds a raw SQL script with these steps:

- Lines 7–11 `DELETE FROM roles` for admin and superadmin.
- Lines 14–21 set 12 memberships to `terminated`.
- Lines 34–43 cancel any event whose title matches `%Демо%`, `%Demo%` or `%Smoke%`.
- Lines 46–55 revoke invites.

None of these steps writes `audit_logs`, revokes sessions (`SessionService.revokeAll` on terminate), or emits the outbox `membership.terminated` / `event.cancelled`. Nothing checks which database the script runs against: there is no `APP_ENV` check, and no check for a staging-only marker such as `current_database()`. The spec says: "Staging seed cleanup stays under feature 34 / `pre-launch-cleanup.md`, not this code feature."
**Why it matters**: AGENTS.md requires critical actions (role revoke, membership termination) to be audited and statuses to change only through TZ 3.3 transitions owned by their module. If someone pastes this script into the wrong `psql` session, it terminates real `LCC-0001…0011` members and cancels real events whose titles contain «Демо», with no audit trail. It also mixes an ops change into a UI-polish PR, which makes the PR harder to review and revert.
**Suggested fix**: Take the script out of the 0079 change and move it under feature 34. If it stays, add a hard guard at the top: abort unless the database is the staging database. Prefer running the termination and role steps through the application services, or a Nest script like `seed:demo` with an `APP_ENV` guard, so audit, session revoke and outbox all fire. Otherwise, at minimum, insert matching `audit_logs` rows in the same transaction.

## Minor

### 🟡 Empty state flashes on first mount, `apps/admin/src/features/audit/AuditSettingsPage.tsx:72`

**Problem**: `journalLoading` starts as `false`, and the load only starts in a passive `useEffect` (line 151). When the page opens straight on `#/audit`, the first paint has `logs = []` and `journalLoading = false`, so «Журнал пуст» renders for one frame before the request starts.
**Why it matters**: AC-3 says "Empty state shows only after the request finishes." Here it shows before the request begins, which is the exact flicker the AC targets. Switching tabs by click usually hides this because React flushes effects synchronously for discrete events, so the manual check in `verify.md` can miss it.
**Suggested fix**: Initialise with `useState(initialTab === "journal")`, or track a `journalLoaded` flag and show the empty text only when `journalLoaded && !journalLoading && logs.length === 0`.

### 🟡 Error and «Журнал пуст» render together, `apps/admin/src/features/audit/AuditSettingsPage.tsx:110`

**Problem**: When a reset load fails, `setLogs([])` runs and loading ends. The page then shows the error and the empty-journal text at the same time (lines 160 and 244).
**Why it matters**: A 403 or 500 reads as "the journal is empty" to a superadmin doing forensics.
**Suggested fix**: Hide the empty state while `error` is set, or only after a successful fetch.

### 🟡 «Загрузить ещё» is not disabled while loading, and responses can arrive out of order, `apps/admin/src/features/audit/AuditSettingsPage.tsx:261`

**Problem**: The new `journalLoading` flag isn't used to disable the load-more or submit buttons. A double click sends the same `cursor` twice and appends duplicate rows with duplicate React `key={row.id}`. Pressing «Применить» while the tab-enter load is still in flight lets whichever response arrives last win, so stale filters can overwrite fresh results.
**Why it matters**: The journal shows duplicate rows, React logs key warnings, and the list can silently mismatch the active filters.
**Suggested fix**: Set `disabled={journalLoading}` on both buttons. Add a request sequence ref (or `AbortController`) and ignore responses that are not the latest.

### 🟡 Admins without profile or membership still show the UUID prefix as the actor, `apps/admin/src/features/audit/AuditSettingsPage.tsx:255`

**Problem**: `actorLabel` comes only from `profiles` and `memberships`. Admin-only accounts get neither: admin auth never calls `ensureMemberProfile`. Their actions (`ADMIN_SIGN_IN`, `SETTINGS_UPDATE`, `ROLE_ASSIGN`) are a large share of the journal, and for them the UI falls back to `actorId.slice(0, 8)`.
**Why it matters**: AC-1 says the UI must never show only the first 8 UUID characters as the primary actor text. The demo `verify.md` passed because the demo admin happens to have a profile. A real pilot superadmin may not.
**Suggested fix**: Add a third fallback in `pickActorLabel`, such as `@telegramUsername` from the auth-owned `users` table, read the same way. Or show a localized «Администратор · xxxxxxxx» so the UUID prefix is never the only text. Add a test for this case.

### 🟡 `members_export` entity type has no Russian label, `apps/admin/src/features/audit/audit-labels.ts:57`

**Problem**: `MembersExportService` writes `entityType: "members_export"` (`apps/server/src/modules/admin/application/members-export.service.ts:64`), but `ENTITY_KEYS` doesn't include it. `MEMBER_EXPORT` rows therefore show the raw table name.
**Why it matters**: AC-2 covers "peers already written by the writer". Every other literal `entityType` on the server is mapped; this is the one gap.
**Suggested fix**: Add `members_export` → «Выгрузка членов» to `ENTITY_KEYS` and i18n, and add it to the test.

### 🟡 Audit reads two other modules' tables from its http layer, and duplicates a profiles read, `apps/server/src/modules/audit/http/audit.controller.ts:13`

**Problem**: The audit module is a leaf that `profiles` and `membership` import. It now queries `profiles` and `memberships` directly inside the controller. The profiles name lookup reimplements `ProfileSeedService.getDisplayNames` (`profiles/application/profile-seed.service.ts:74`). The spec allowed the direct read to avoid a module cycle, and there is precedent (`access/infra/principal.loader.ts`). Still, AGENTS.md says "чужие данные через публичный API модуля" (other modules' data goes through their public API), and it puts data access in `infra`, not `http`.
**Why it matters**: Schema changes in profiles or membership now silently affect audit, depcruise can't see it (the schema files are shared), and the logic can't be tested without the whole controller.
**Suggested fix**: Pick one of two routes. The first is to move the lookup into `audit/infra` behind a small `ActorLabelReader` and test it there. The second, better for boundaries, is to declare an `AUDIT_ACTOR_LABEL_PORT` in audit and bind it in `admin` or `home` to `ProfileSeedService` plus the membership public read, the same port pattern as `MEMBER_RATING_PORT`.

### 🟡 `actorId` filter is not validated, so a bad value returns 500, `apps/server/src/modules/audit/http/audit.controller.ts:51` (pre-existing, made more likely here)

**Problem**: `actorId` goes straight into `eq(auditLogs.actorId, actorId)` on a `uuid` column. Any non-UUID value, such as a name an admin types now that names are shown, makes Postgres raise `22P02`, which surfaces as a 500 rather than a 422.
**Why it matters**: Now that the journal shows names instead of IDs, admins are more likely to type a name into the «Актор» filter. They get a generic load error instead of a clear message.
**Suggested fix**: Validate with `z.string().uuid()` and return `audit_actor_invalid` as a 422, as the `from`/`to`/`cursor` filters already do. Optionally hint in the UI that the filter expects a UUID, or use `MemberPicker` there.

## Nits

- ⚪ `apps/admin/src/features/audit/AuditSettingsPage.tsx:255`: The label is the actor's current, user-editable display name, and it is not unique, so two «Анна» are indistinguishable. Consider a muted short ID or a `title={row.actorId}` so the forensic identity stays one hover away. The spec says labels are "additive", but the UI now replaces the ID.
- ⚪ `apps/admin/src/features/content/template-titles.ts:3`: This hand-copies the 21 keys of the server's `DEFAULT_TEMPLATES`, and nothing guards against drift. A new server template would quietly fall back to the raw key. Acceptable, but consider exposing the key list from `@lcc/contracts` and adding a coverage test.
- ⚪ `apps/admin/src/styles.css:2275`: Making `.row-actions` flex with a 0.75rem gap globally changes spacing on every row-actions bar: erasure, announcements, venues and events. Only broadcast was checked. Also, `.admin-filters.row-actions` (line 953) overrides it with a 0.65rem gap, below the AC-5 minimum, if that combination is ever used for these buttons.
- ⚪ `docs/specs/0079-admin-desk-qa-polish.md:4`: "In Progress (verify PASS…; review owed)" is fine, but the uncommitted `pilot.md` unchecks "Document it" without saying why. That reversal is correct, because the old line described 0081, but the reason is worth recording in the commit message.

## Strengths

- `pickActorLabel` is a pure domain function that trims whitespace and has a clear priority order (name, then number, then null). The lookups are batched with deduped IDs and run as two parallel `inArray` queries on primary-key and unique-indexed columns, so there is no N+1 and the work is bounded by `limit ≤ 100`.
- Every client label helper falls back to the raw code for unknown values. All strings live in `@lcc/i18n`. BR titles keep the code beside the human title (`BR04: …`), which meets AC-4 without losing operator searchability. The template key stays visible in muted `code` text.
- The loading state uses `try/finally`, so the flag can't get stuck after an error.

## Test coverage

Covered: `pickActorLabel` (3 cases), `auditEntityLabel` (3 known types plus fallback), and `messageTemplateTitle` (2 known keys plus fallback). All pass locally.

Not covered:

- The controller's actor-label join and response shape (Major above).
- The journal loading, empty and error state machine in `AuditSettingsPage`.
- Whether `ENTITY_KEYS` covers every server-written `entityType`. A table-driven test listing the writer's literals would have caught `members_export`.
- The cleanup SQL, which has no test and no guard.
