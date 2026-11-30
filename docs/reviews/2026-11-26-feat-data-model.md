# Review, feat/data-model, 2026-11-26

**Reviewed by**: claude-opus (author on a different model)
**Scope**: ~30 files (data model focus: `apps/server/src/db/**`, `apps/server/drizzle/**`, `drizzle.config.ts`, `db.module.ts`, `postgres.indicator.ts`, `apps/server/package.json`, `docs/specs/0002-data-model/**`), uncommitted (all untracked vs `main`)
**Verdict**: Changes requested

## Summary

The change adds the full Drizzle schema for ТЗ §13 (17 owner-split schema files, 24 pg enums, `membership_number_seq`), one forward migration, a migrate+seed script for BR01–BR16, a UUID v7 helper, a shared `DbModule` pool and the Postgres readiness check reusing it. Enums, FKs, uniques and checks match the spec closely and `drizzle-kit check` is clean. The headline gaps: the spec's whole **Indexes** section was not implemented (the migration has zero non-unique indexes), AC-7's Zod read-side validation of BR values does not exist although the build plan marks it done, and the DB-level invariants the spec calls load-bearing (partial uniques, checks) are almost entirely untested.

## Major

### 🟠 Spec "Indexes" section not implemented, `apps/server/drizzle/0000_tranquil_whistler.sql:383-404`

**Problem**: Spec 0002 §Indexes lists 15 indexes: `registrations (event_id, status)`, `(member_id, created_at)`, `events (status, start_at)`, `notifications (user_id, created_at DESC)` plus an unread partial, `audit_logs (entity_type, entity_id, created_at)` and `(actor_id, created_at)`, `rating_ledger (member_id, calculated_at)` and `(calculation_run_id)`, `games_results (tournament_id, round_no)`, `leads (status, status_changed_at)`, `outbox_messages (published_at) WHERE published_at IS NULL`, `applications (user_id, status)` and `(decided_at)`. None of these exist in the schema files or in the migration. Every `CREATE INDEX` in the SQL is a `UNIQUE` one. Postgres does not index FK columns automatically, so `rating_ledger.member_id`, `games_results.tournament_id`, `seat_offers.registration_id`, `notifications.user_id` and others are also unindexed.
**Why it matters**: The outbox poller, the event list, the notification feed, the audit lookups and the rating history will all run as seq scans. Unindexed FK columns also make `ON DELETE` checks on parent tables scan the child table. The spec's stated goal is "one migration before slices, no breaking migrations", and AC-1 and AC-8 are reported green while a whole section is missing. The build plan step 3 is ticked anyway.
**Suggested fix**: Add the listed indexes with `index(...)` in each owner's schema file (partial and `DESC` where the spec says so), plus indexes on the FK columns used for lookups. Then regenerate. Since nothing is merged yet, regenerating `0000` is still acceptable. Add a live test that asserts the expected index names exist in `pg_indexes`.

### 🟠 AC-7 Zod validation of BR values missing, `apps/server/src/db/seed/business-rules.ts:4`, `apps/server/src/modules/settings/`

**Problem**: AC-7 requires "Zod-схема value на чтении в `settings`", and the spec gives a Zod shape per BR code. The seeds are typed `Array<{ code: string; value: unknown }>`, and the `settings` module contains only `.gitkeep` files. No Zod schema exists anywhere for BR values, and the seed data is not validated against the shapes. The build plan step 4 is still marked `[x]`.
**Why it matters**: `settings` is the single source of truth for BR (AGENTS.md). Without the shared schema, each consuming slice will cast `value` ad hoc, which copies the rule shapes into several places (forbidden by AGENTS.md). A malformed admin edit would also surface only at runtime deep inside auth or events code.
**Suggested fix**: Define `businessRuleValueSchemas` (a code→Zod map) in the `settings` domain or in `packages/contracts` if the admin UI will edit BR values. Type the seed array from it with `satisfies`, and add a test that every seed parses. Alternatively, mark AC-7 as partial in the spec and move the read path to a named follow-up. Do not leave it ticked.

### 🟠 DB-guaranteed invariants are largely untested, `apps/server/src/db/schema.uniques.live.test.ts`, `apps/server/src/db/schema.constraints.test.ts`

**Problem**: The only behavioural constraint test is the duplicate `users.telegram_id` check. The static tests only assert that some column names exist, which typecheck already effectively guarantees. None of the following load-bearing constraints is exercised:

- the roles NULLS-NOT-DISTINCT emulation (duplicate global role rejected; the same role on two different events allowed)
- `applications_one_open_per_user_uidx` (a second draft is rejected; a new draft after `rejected` is allowed)
- `registrations_event_member_uidx` (AGENTS.md: "уникальность (мероприятие, член) гарантирует БД")
- `games_results_current_lineage_uidx`
- `seat_offers_one_pending_uidx`
- `invites_used_count_bounds`
- `events_capacity_bounds`
- `memberships_number_uidx`

**Why it matters**: The spec and AGENTS.md treat these as the guarantee, not app code. Partial indexes with hand-written `where` SQL are exactly where a typo, such as a wrong status literal, passes typecheck and `drizzle-kit check` silently. AGENTS.md also asks for test-first development on registration and RBAC invariants.
**Suggested fix**: Extend the live suite with one rejecting case and one allowed case per constraint above, each in a transaction that is rolled back. That gives isolation without delete cleanup. Hand off to `/test`.

## Minor

### 🟡 One-active-session-per-(user, client) hard unique, `apps/server/src/db/schema/auth.ts:39-41`

The spec says this is enforced "in app + partial unique **optional**". The partial unique is filtered on `revoked_at IS NULL` only, so an expired session that was never revoked still blocks a new login for the same client. Login must therefore always revoke the previous row first, or it fails with error 23505. It also means a member cannot use the PWA on a phone and a laptop at the same time. This product decision deserves an explicit choice in spec 0002 (or Q-entry). Otherwise, drop the index and keep the rule in the auth application layer.

### 🟡 Missing sanity CHECKs on counters and positions, `apps/server/src/db/schema/events.ts:45-49`, `invites.ts:31-35`, `tournaments.ts`

- `registered_count >= 0`, `capacity IS NULL OR capacity >= 0`, and `invites.max_uses >= 1` are absent. A double-decrement bug would drive `registered_count` negative, and the capacity check would not catch it.
- `games_results` has no `UNIQUE (lineage_id, version)` and no `white_member_id <> black_member_id`.
- `registrations.waitlist_position` is not tied to `status = 'waitlisted'`.

These checks cost almost nothing to add now and would need a migration later.

### 🟡 Append-only tables are append-only by convention only, `apps/server/src/db/schema/rating.ts:14`, `infra.ts:33`

`rating_ledger` and `audit_logs` are described as append-only (AC-4, AGENTS.md: "не перезаписываются"), but nothing at the DB level prevents `UPDATE` or `DELETE`. Consider a `BEFORE UPDATE OR DELETE` trigger that raises, or `REVOKE UPDATE, DELETE` from the app role. The retention job for audit redaction would then need a separate role or an explicit bypass. At minimum, record the decision in the spec.

### 🟡 Missing FKs, `apps/server/src/db/schema/profiles.ts:10`, `tournaments.ts:67`

`profiles.avatar_file_id` has no FK to `files`, while `venues.cover_file_id` does. `games_results.supersedes_id` has no self-FK. Both can dangle silently, so add `references` with `set null` and `restrict` respectively.

### 🟡 Leads unique `contact_hash` vs BR16 per-day semantics, `apps/server/src/db/schema/leads.ts`

`leads_contact_hash_uidx` is permanent, so a second submission from the same contact is rejected until the BR15 purge (180 days). BR16 `maxPerContactPerDay: 1` suggests a daily allowance instead. This matches the spec text, but the two rules conflict. Clarify whether re-submission should upsert the existing lead or be allowed after a day.

### 🟡 Health timeout timer never cleared, `apps/server/src/modules/health/postgres.indicator.ts:15-21`

Each `/ready` probe leaves a 2 s `setTimeout` pending even when the query wins the race. Under frequent probes this means steady timer churn, and on shutdown it can delay a clean exit. Clear the timer in `finally`, or use `AbortSignal.timeout` together with pg `query_timeout` or `statement_timeout`.

### 🟡 No production migration path, `apps/server/Dockerfile`, `apps/server/package.json:13`

`db:migrate` runs through `tsx` (a dev dependency) with `../../.env`. The image copies only `dist`, and not `drizzle/` (the migration SQL). As built, migrations cannot run in staging or production. AGENTS.md requires staging to match production from the first feature. Either copy `drizzle/` into the image and run `node dist/db/migrate.js`, or record the deploy-time migration step as an explicit follow-up for feature 27.

## Nits

- ⚪ `apps/server/src/db/schema/*.ts`, PKs have no `.$defaultFn(newId)`. Every insert must pass `id` manually. This is safe because it fails on NOT NULL, but it is noisy. `$defaultFn` still keeps generation in the application.
- ⚪ `apps/server/src/db/schema/access.ts:24-30`, PG17 and Drizzle support `unique().on(...).nullsNotDistinct()` natively. The dual partial indexes are equivalent but diverge from the AC-2 wording.
- ⚪ `apps/server/src/db/schema/auth.ts:15`, `bigint` `mode: "number"` is fine for Telegram IDs (52 bits or fewer). A one-line note on why this is safe would prevent a future "fix" to `string`.
- ⚪ `apps/server/drizzle.config.ts:8-10` and `drizzle/meta`, the fallback URL hard-codes local credentials. This is local only and matches `.env.example`, but prefer failing when `DATABASE_URL` is unset, as `migrate.ts` does.
- ⚪ `apps/server/src/db/seed/business-rules.test.ts:33`, `toMatch(/-/)` is a weak assertion. Reuse the UUID v7 regex.
- ⚪ Spec 0002 says `games_results` is "INSERT-only", but flipping `is_current` requires an `UPDATE` of the previous row. Reword the spec to say "values immutable; only `is_current` flips".

## Strengths

- The ownership split is clean: one schema file per owning module, the rating cache lives in `member_ratings` and not on `memberships` (with a test guarding it), and the outbox and idempotency tables sit under db infra as the spec says.
- The migration matches the spec's enums exactly, partial uniques use the right predicates, the FK `ON DELETE` choices follow the erasure matrix (memberships `restrict`, games and ledger `set null`, sessions and push `cascade`), and `drizzle-kit check` is clean.
- `DbModule` exposes one pool closed in `onModuleDestroy`, which health reuses. `/ready` does not leak driver messages, and a test covers that.
- The BR seed is idempotent (`onConflictDoNothing` on `code`), so re-running the migration does not clobber admin edits.

## Test coverage

Covered: UUID v7 shape, membership-number formatting (including widening after 9999), BR seed codes and BR12 start rating, presence of key tables and 16 seeded rules (live), the `telegram_id` unique (live), and health live/ready/503 without leaks. Not covered: every partial unique and CHECK except `telegram_id` (see Major), the roles NULLS-NOT-DISTINCT emulation, idempotent re-seeding, the migrate script, and the indicator timeout path. The static "schema constraints" tests check column names only and do not exercise constraints.
