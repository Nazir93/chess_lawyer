# Review, feat/lcc-rating (feature 22, spec 0026), 2026-11-28

**Reviewed by**: Claude Sonnet 5.5 (author on Composer)
**Scope**: ~22 files in the rating-focused paths (rating module, admin rating page, contracts/i18n/audit additions, verify script), uncommitted
**Verdict**: Blocked

## Summary

Feature 22 adds a pure Elo domain (`elo.ts`), a `rating` service/store, an outbox consumer plus poller, an admin A09 ledger/recalculate controller, and a small admin UI. The Elo math is correct and matches all five approved examples. The pipeline from `tournament.published` to ledger works on the happy path (11 rating tests pass, `pnpm depcruise` is clean). The recalculation design is the problem: every correction or recalculation hard-deletes the ledger and replays everything non-atomically. That destroys rating history, which the spec and AGENTS both forbid, and it can leave members with stale ratings and no ledger rows.

## Blockers

### 🔴 Recalculation deletes the rating protocol (history is not preserved), `apps/server/src/modules/rating/infra/rating.store.ts:162` / `rating.service.ts:96`

**Problem**: `rebuildAll()` calls `deleteRunsForTournaments(ids)`, which runs `DELETE FROM rating_ledger WHERE tournament_id IN (...)` for every published tournament. It then rewrites the ledger from scratch. Every `tournament.corrected` event and every admin `POST /recalculate` erases the previous runs. The only trace left is one audit row with `{ formula }`.
**Why it matters**: The spec says "ledger is append-only per run (correction opens a new run after reversing the previous run)". The scope's Done-when says "история сохраняется". AGENTS says "Результаты и рейтинг не перезаписываются: новая версия и пересчёт от точки изменения". The ledger is the club's audit trail for a rating members will care about. Once deleted it can't be reconstructed, and there is no way to see what a rating was before a correction. Because `recalculate` replays all tournaments, a single click wipes the whole protocol and rewrites it, with `calculatedAt` reset. The ledger table also has no `superseded`/`reversal` column to support versioning.
**Suggested fix**: Make the ledger append-only. Either (a) write compensating reversal rows for the previous run (new `calculationRunId`, `kind = reversal`, or a `supersededByRunId`/`revertedAt` column) and then a fresh run, or (b) mark old runs as superseded and exclude them from "current" reads. This needs a migration and a spec/ADR note. Replay only from the affected tournament forward (by `publishedAt`), not from all tournaments, as AGENTS and AC-3 describe.

### 🔴 Members dropped from a tournament by a correction keep stale ratings, `apps/server/src/modules/rating/application/rating.service.ts:83-103`

**Problem**: `rebuildAll()` only resets `member_ratings` for members who appear in games of the current snapshots (`memberIds` is built from `snap.games`). The old ledger rows are then deleted. Any member who was in the previous run but not in the corrected data is never reset and never replayed. Examples: a correction swaps a player (A vs B becomes A vs C); a result becomes a forfeit or bye (`isRated` false, so the game is filtered out of the snapshot); or the tournament's rating policy changes to unrated. B keeps their old ±Δ and `rated_games_count` with no ledger row. The same applies to a tournament that was moved back to `draft` through `putGames`: it is excluded from `listPublishedIdsByPublishedAt`, so its ledger rows are never deleted and its effects are never undone.
**Why it matters**: Ratings silently become wrong and irreconcilable with the protocol, and the damage compounds in later tournaments through opponent ratings and K-factor.
**Suggested fix**: Compute the reset set from the union of (members in existing ledger rows for the affected scope) and (members in the new snapshots), or reset every row in `member_ratings` when replaying from scratch. Add a test where a correction removes a player from a tournament. Decide explicitly how a tournament that returns to `draft` after publication gets its run reversed.

## Major

### 🟠 Rebuild is neither atomic nor serialized, `apps/server/src/modules/rating/application/rating.service.ts:83-103`, `rating.store.ts:76-148,182-190`

**Problem**: `rebuildAll` is a series of separate DB calls: delete ledger, reset members one by one, then `applyRun` per tournament in its own transaction. `applyTournament` reads ratings with no lock and writes later. If the process dies or one tournament throws midway, the database is left with deleted ledger rows, reset ratings and a partial replay. The poller is a bare `setInterval` with no re-entrancy guard, and `drain()` has no `FOR UPDATE SKIP LOCKED`. Two overlapping drains (slow run longer than 3 s, two worker replicas, or local API plus worker) can run `rebuildAll` concurrently. A concurrent admin `POST /recalculate` also races them.
**Why it matters**: Interleaved resets and replays corrupt ratings. A crash leaves a half-rebuilt state, and the admin endpoint returns a 500 with the damage already done.
**Suggested fix**: Run a rebuild in one transaction, or take a `pg_advisory_xact_lock` for the rating domain around any ledger-mutating operation. Claim outbox rows with `FOR UPDATE SKIP LOCKED` or add a single-flight guard to the poller. Replace the per-member loops with batched statements.

### 🟠 Outbox drain has no ordering, so incremental application is order-dependent, `apps/server/src/modules/rating/application/rating-outbox.consumer.ts:24-32`

**Problem**: The select has no `orderBy` (outbox has `created_at`). `onTournamentPublished` for a tournament without a run only applies that tournament on current ratings, with no rebuild. If tournaments A and B are published back to back and B's row is returned first, B is applied before A. This contradicts the `publishedAt` chronology that `rebuildAll` uses. A later rebuild gives different numbers.
**Why it matters**: Elo is order-dependent across tournaments, so the result depends on database row order.
**Suggested fix**: Order by `createdAt, id`. Either always replay from the earliest unapplied `publishedAt`, or detect "an earlier-published tournament has no run yet" and rebuild.

### 🟠 Poison messages retry forever with no cap or backoff, `apps/server/src/modules/rating/application/rating-outbox.consumer.ts:36-46`

**Problem**: On failure the row stays unpublished and is retried every 3 s indefinitely, logging a warn each time. There is no attempt counter or dead-letter state. A deleted tournament or an invalid payload makes `getRatedSnapshot` return null, and `applyTournament` throws `NotFoundException` forever. A permanently failing early row also holds the `limit(20)` window, so with an ordered drain it could starve later events.
**Suggested fix**: Add attempts and a dead-letter or failed state, and log structured errors. Skip with a warning when the tournament is missing.

### 🟠 `recalculate` ignores `tournamentId` and does a full replay, `apps/server/src/modules/rating/application/rating.service.ts:43-60`

**Problem**: The endpoint and UI say "Пересчитать от турнира" and AGENTS says "от точки изменения". The implementation only checks that the tournament exists, then calls `rebuildAll()` for the whole system. It does not require the tournament to be published or rated, so calling it on a draft tournament triggers a full rebuild and an audit row claiming it recalculated that tournament. The audit metadata has no scope information.
**Suggested fix**: Validate status and policy (409/400 otherwise). Replay from that tournament's `publishedAt` forward only. Record the affected tournament list and run ids in the audit metadata.

### 🟠 Untested core scenario: correction and rebuild logic, `apps/server/src/modules/rating/application/rating.service.test.ts:72-102`

**Problem**: The only rebuild test uses a snapshot with `games: []` and asserts that mocks were called. There is no test for multi-tournament replay order, correction removing or changing a player (blocker 2), forfeit/bye skipping through `scoreFromResult`, rated vs unrated tournaments, K-factor carrying across tournaments (`ratedGamesCount`), or `applyRun`/store behavior. `RatingStore` has zero tests, and neither does the controller (RBAC and validation). The outbox consumer test mocks Drizzle's chain, so it checks mocks rather than behavior.
**Suggested fix**: Add a service-level test with an in-memory fake store for T1 then T2 and a correction in T1, asserting final ratings and ledger contents. Add controller tests for 403 on non-admin and 400 on bad input. Add a store integration test against Postgres for `applyRun`/reset.

## Minor

### 🟡 Unvalidated query params can cause a 500, `apps/server/src/modules/rating/http/admin-rating.controller.ts:23-41`

`memberId` is passed straight to a `uuid` column, so a non-UUID value throws a Postgres error (500). A fractional `limit` such as `1.5` also reaches SQL. The POST body is validated with Zod, but the GET query is not, and the contracts package has `RatingLedgerResponseSchema` but no query schema. Use a shared Zod query schema in `@lcc/contracts` for both.

### 🟡 Ledger exposes a bare membership id and has no stable ordering, `rating.store.ts:164-176`

The list orders only by `calculatedAt desc`. Rows in one run share a timestamp, so pagination or ordering is unstable. Add `id` as a tiebreaker. There is no cursor, only `limit` up to 200, and the UI shows only the first 8 chars of the uuid, which is not usable without member numbers or names. This is acceptable for the tracer but worth noting.

### 🟡 Dead and misleading code in the store, `rating.store.ts:62-66,118-146,149-157,192-210`

`reverseRun`, `listByRun`, `membersTouchedSince` and `latestRunForTournament` are unused or only partly used. `reverseRun` decrements `ratedGamesCount` by 1 regardless of how many games the member played, which is wrong. The comment above `deleteRunsForTournaments` is stream-of-consciousness. Remove the dead methods, or implement reversal for real as part of the fix for blocker 1.

### 🟡 N+1 queries, `rating.store.ts:37-47,178-190` and `rating.service.ts:87-93`

`getMembers` calls `ensureMember` (select, insert, select) per id. `resetMembersToStart` does the same per id. `applyRun` does a select and update per entry. `rebuildAll` fetches each tournament snapshot serially. Acceptable at club scale, but a single `INSERT ... ON CONFLICT DO NOTHING` and `UPDATE ... WHERE member_id = ANY` would be simpler and faster.

### 🟡 Audit is written outside the state change, `rating.service.ts:51-59`

`RATING_RECALCULATE` is written after the rebuild, not in the same transaction. A failure between the two leaves an unaudited recalculation. Other modules write audit in the same transaction.

### 🟡 Admin guard uses `tournamentsPublish`, not a rating policy, `admin-rating.controller.ts:22,45`

It currently resolves to `isAdmin`, which matches the spec ("admin+"). But the rating ledger and recalculation are now coupled to tournament publication permissions. Add a `rating.*` matrix entry so the permissions can diverge.

### 🟡 Verify script touches the real DB and hard-codes ids, `scripts/verify-rating.mjs:62-110`

It inserts users, memberships, venues and events into whatever `DATABASE_URL` points at (default local). It also hard-codes an admin id and a white member id from the author's local database, and uses a fixed telegram id. Guard against non-local `DATABASE_URL`, clean up after itself, and derive ids from the DB.

### 🟡 Spec and scope bookkeeping, `docs/specs/0026-lcc-rating/index.md`, `docs/scope/chess.md`

The spec's Decision says ledger is append-only, but the implementation deletes it (see blocker 1). The spec's AC-3 and the scope item both say "от точки изменения" while the code does a full replay. Either the code or the spec must change. The follow-up "Notify … rating changed" is correctly deferred.

## Nits

- ⚪ `apps/server/src/modules/rating/domain/elo.ts:94` — `Math.round` rounds exact `.5` toward +∞, so `-2.5` becomes `-2` and `+2.5` becomes `3`. This is asymmetric for the two players of one game. Spec says `Math.round`, so fine, but worth a one-line comment or a test.
- ⚪ `apps/server/src/modules/rating/application/rating.service.ts:137` — `whiteScore as Score` is redundant after the null check.
- ⚪ `apps/server/src/modules/rating/application/rating.service.ts:38-41` — `void tournamentId;` to silence an unused param; drop the parameter or use it.
- ⚪ `apps/server/src/modules/rating/application/rating.service.ts:152` — `byId.get(id)!` relies on `getMembers` seeding; fine but assert explicitly.
- ⚪ `apps/server/src/modules/rating/application/rating-poller.service.ts:1` — import line exceeds Prettier width; run `format:check`.
- ⚪ `apps/admin/src/features/rating/RatingPage.tsx:62,87` — hard-coded `"uuid"` placeholder should come from i18n.
- ⚪ `apps/admin/src/features/shell/AdminShell.tsx` — diff also wires leads, venues, members, events and results pages. That is unrelated to feature 22 and belongs in other change sets.
- ⚪ `apps/server/src/modules/rating/infra/rating.store.ts:5` — `FORMULA_VERSION` from domain is imported into infra; fine, but pass it in from the service to keep infra free of domain constants.

## Strengths

- `domain/elo.ts` is pure (no Nest/DB), small, and well structured. The batch-per-tournament semantics from the spec (start ratings, sum then round once) are implemented exactly, with K determined from pre-tournament `ratedGamesCount`.
- All five approved examples from spec AC-2 are encoded as tests with expected values taken from the spec, as AGENTS requires, and they pass.
- Module boundaries are respected: `rating` reads tournaments only through `TournamentsService` exported from `index.ts`, owns its tables, and `pnpm depcruise` is green. Server-side RBAC is on the controller (`AdminClientPolicy` + matrix) and the POST body is Zod-validated.
- Outbox processing is idempotent for the paths it covers (`ensureMember` and replay are safe to retry), and topic sets do not overlap with the notifications consumers. The i18n wording keeps "внутренний рейтинг … не официальный ФШР/FIDE".

## Test coverage

Domain: strong for the Elo formula and the five approved examples. Missing: forfeit/bye skipping through `scoreFromResult`, repeated players across games in one batch beyond example 4, ratings crossing the K=20 threshold. Application: one happy-path publish test plus a mock-only recalculate test; no coverage of correction, multi-tournament ordering, unrated tournaments, error paths, or the stale-member case. Infra and HTTP: `RatingStore` and `AdminRatingController` have no tests (RBAC denial and input validation are untested). The outbox consumer tests assert on mocked Drizzle chains, not behavior. Verified locally: `vitest run src/modules/rating` passes (11 tests) and `pnpm depcruise` reports no violations.
