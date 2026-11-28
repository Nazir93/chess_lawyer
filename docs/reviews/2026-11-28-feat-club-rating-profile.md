# Review, feat/web-push (feature 23 / spec 0027 slice), 2026-11-28

**Reviewed by**: Claude Sonnet 5.5 (author model unknown)
**Scope**: ~30 files (feature 23 paths only), uncommitted vs main
**Verdict**: Changes requested

## Summary

The change adds the member-facing club rating: `GET /v1/ratings`, a `MemberRatingSummary` on home, profile and catalog detail, tournament and game history, and the web screens (S12, S13 via S14, S06, S15). The module boundary is sound. `profiles` reaches rating only through `MEMBER_RATING_PORT`, which `home` implements. `pnpm depcruise` is green, and the server and web vitest suites in the touched areas pass. The headline problems are in the read path. The leaderboard and summary are N+1 heavy, and a GET performs writes. The summary W/D/L and `tournamentsCount` are silently capped. The AC-2 to AC-5 logic that decides privacy masking and delta has no tests.

## Major

### 🟠 Leaderboard and summary read path is N+1 heavy and writes on GET, `apps/server/src/modules/rating/application/rating.service.ts:101-192`, `infra/rating.store.ts:37-47`

**Problem**:

- `listLeaderboard` calls `store.getMembers(allActiveIds)`. That runs `ensureMember` (a SELECT, then an INSERT if missing) sequentially for every active member (up to 1000) on every request.
- For each of the up to 100 rows on the page it then calls `deltaForMember`. That loops over all published tournaments, calling `getRatedSnapshot` (2 queries and all games) plus `latestRunForTournament` and `deltaInRun`.
- It also calls `tournaments.listMemberHistory` per row. That loops over published tournaments again, with `findById`, event lookup, games, labels, names and flags per tournament, and recomputes standings each time.
- `getMemberSummary` (home, profile, catalog detail) repeats the same pattern with 50 tournaments and 200 games.
- Roughly, a page of 50 rows with T published tournaments costs on the order of 50·T·(6+) queries.

**Why it matters**: The spec says "No new tables. No writes" and describes a `LEFT JOIN member_ratings` with a 1200 fallback. Instead, a read endpoint inserts rows. Latency grows linearly with tournament count and page size on the hottest member screens, and each home load triggers the same scan. This conflicts with the NFR headroom rule ("запас под NFR с первой фичи").

**Suggested fix**:

- Read `member_ratings` for the listed ids in one query and fall back to 1200/0 in memory. Do not call `ensureMember` on read.
- Add batched store methods in `rating` and `tournaments`:
  - the latest run per tournament in one query;
  - the delta per member for the last qualifying tournament in one query;
  - the per-member rated tournaments count in one query.
- Compute `tournamentsCount` and `delta` for the whole page in a few queries, not per row.
- Reuse those batched queries for the summary.

### 🟠 Summary W/D/L and `tournamentsCount` are silently truncated and diverge from the spec definition, `rating.service.ts:46-78`, `tournaments.service.ts:77-213`

**Problem**:

- `getMemberSummary` derives `wins/draws/losses` from `listMemberHistory({ maxTournaments: 50, maxGames: 200 })`. Members with more than 50 tournaments or 200 rated games get wrong totals, and nothing signals the cut-off.
- `tournamentsCount` is `history.tournaments.filter(rated).length`, so it is capped at 50. It also counts tournaments where the member only has forfeit or bye games. The spec's Assumed section says "distinct rated tournaments with ≥1 rated non-forfeit game".
- The leaderboard row calls `listMemberHistory` with `maxGames: 1`, but still uses the tournament count from the same capped query.
- `ratedGamesCount` comes from the ledger while W/D/L comes from `games_results`. They can disagree after corrections (see the Minor on stale runs).

**Why it matters**: The headline numbers for AC-1 and AC-4 are wrong for the most active members, who are the ones at the top of S12.

**Suggested fix**:

- Compute W/D/L and `tournamentsCount` with an uncapped aggregate query (rated, current, non-forfeit and non-bye games in published or corrected tournaments).
- Keep the caps only for the lists (`tournamentHistory` ≤ 20, `games` ≤ 50).
- Make `tournamentsCount` follow the Assumed definition.

### 🟠 Missing tests for the privacy- and delta-critical logic (AC-2, AC-4, AC-5), `rating.service.test.ts`, `tournaments.service.ts`, `home/application/member-public-read.service.ts`

**Problem**: With tests configured, the following branching logic has no coverage:

- `RatingService.deltaForMember`, including the spec's "member dropped after a correction, so skip that tournament" case, which the spec's Critical tests table names explicitly.
- `attachHistoryDeltas`, `getMemberSummary`, and leaderboard pagination, cursor and admin viewer.
- `TournamentsService.listMemberHistory`: opponent masking, forfeit and bye exclusion, W/D/L mapping and caps.
- `getLatestPublishedTop3`, with its masking and fewer-than-3 players case.
- `MemberPublicReadService`.
- Catalog detail extras. The spec table lists "Catalog hidden → 404; visible gets summary + history limits" and "Home myRating + recentResults".

The only new rating test for this slice is one leaderboard ordering and masking case, with the delta and history calls mocked to empty values. `scripts/verify-club-rating.mjs` is a manual live script, not part of the suite.

**Why it matters**: Masking mistakes expose hidden members' names, and delta errors silently show wrong rating changes. Both are the kind of thing the project asks to build test-first.

**Suggested fix**: Add service-level tests with fake stores for the scenarios in the spec's Critical tests table. At minimum cover:

- delta selection by the tournament-level latest run, including the dropped-member case;
- opponent label masking for non-admin and admin viewers;
- the history and games caps;
- the Top 3 masking;
- cursor paging.

## Minor

### 🟡 Cursor is a raw `membershipId` and restarts from the top when it is not found, `rating.service.ts:147-151`, `http/ratings.controller.ts`

The spec (AC-1) asks for an opaque base64url cursor carrying the sort tuple plus id. The code uses the plain membership id and accepts any string unvalidated. If that member disappears mid-scroll (suspended, terminated), `findIndex` returns -1 and `start` becomes 0. The next "load more" then re-appends page 1 and `rank` restarts, which is worse than the documented "skip or duplicate one row". Encode the tuple as the spec says. For an invalid or unknown cursor, return 400, or resume by tuple comparison.

### 🟡 Ordering and tiebreak not deterministic, `tournaments/infra/tournament.store.ts:36-43, 87-97`, `rating/infra/rating.store.ts:48-55`

- `listPublishedIdsByPublishedAt` orders by `publishedAt` only. AC-2 requires a `tournament.id` tiebreak. The same list drives rating replay order, so a tie makes replay order nondeterministic.
- `listCurrentGames` has no `ORDER BY`, so `games` is not guaranteed in `roundNo, boardNo` order (AC-4).
- `latestRunForTournament` orders by `calculatedAt` only. The spec and `RatingStore` comment say `(calculatedAt, id)`.
- `rating_ledger` has no `(tournament_id, calculated_at)` index for that lookup.

### 🟡 Stale "latest run" after a correction that leaves no rated games, `rating.service.ts:330-364`, `rating.store.ts:48-55`

`applyTournament` returns `no_games` without writing a run. After `resetAllMembersToStart`, `latestRunForTournament` still returns the pre-correction run. `deltaForMember` and `attachHistoryDeltas` then show Δ from a run that is no longer part of the current ratings. The same happens if a published tournament later becomes unrated and its ledger rows remain. Consider writing an empty or tombstone run, or resolving the "current" run from the last replay.

### 🟡 Rebuild is not atomic for readers or across processes, `rating.service.ts:276-322`

`resetAllMembersToStart` and the per-tournament `applyRun` calls run in separate transactions. During a rebuild, `/v1/ratings`, home and profile can read everyone at 1200 with 0 games. The `rebuildChain` lock is per process. In production the API (admin recalculate) and the worker (outbox consumer) can run rebuilds concurrently. This code is mostly feature 22, but this feature's reads inherit the problem. Wrap the rebuild in one transaction, or take a `pg_advisory_xact_lock`.

### 🟡 Hard-coded Russian strings and duplicated constants on the server, `rating.service.ts:27`, `tournaments.service.ts:~104, 187, 251, 263`, `catalog.service.ts:22-31`, `profile.service.ts:31-40`

- The mask label `"Скрытый участник"` and the fallback title `"Турнир"` are string literals in `rating` and `tournaments`. The spec (AC-1) says i18n, and the project rule is "строки только в `packages/i18n`".
- The `FALLBACK_RATING` object (1200/0) is copied in `catalog.service.ts` and `profile.service.ts`, besides `START_RATING` in `rating/domain`. This breaks "не копировать правила в два места".
- Move the label into i18n, or have the server return a code and let the clients localize it. Take the fallback summary from one exported source.

### 🟡 `opponentUserId` can link to a 404, `tournaments.service.ts:187-198`

Opponent visibility checks only `showInCatalog`, not active membership. A suspended or terminated opponent still gets `opponentUserId`, but catalog detail returns 404 for them. AC-4 says "скрыт/удалён/не в каталоге" gets a null id and the hidden label. Check membership status as well.

### 🟡 `listActiveBasics` silently caps the leaderboard at 1000, `membership/application/membership.service.ts:105-114`

It reuses the admin list with `limit: 1000` and an unrelated sort. Beyond 1000 active members some drop off S12 with no error. This is acceptable at the stated scale, but it should be a named constant, or a dedicated unbounded query.

### 🟡 Duplicate React key and leaked id fragment on home Top 3, `web/src/features/home/HomeScreen.tsx:282`, `tournaments.service.ts:~263`

- `key={`${row.place}-${row.displayName}`}` collides when two masked members tie (same place, both "Скрытый участник").
- When a membership label is missing, the server returns `row.memberId.slice(0, 8)` as the display name. That leaks an internal id fragment to members.
- Use the index in the key. Return the hidden label in the fallback.

## Nits

- ⚪ `apps/web/src/features/rating/MemberRatingBlock.tsx:66`, `apps/web/src/features/home/HomeScreen.tsx:245`: the literal `" · Δ "` bypasses i18n.
- ⚪ `apps/web/src/features/rating/RatingScreen.tsx`: the leaderboard returns `avatarUrl`, but the row ignores it. `fileUrl` in `rating/api.ts` looks unused.
- ⚪ `isProvisional` threshold 10 is a code constant. AC-3 fixes it, but a BR-style setting would be consistent with "сроки/пороги в settings".
- ⚪ `rating/api.ts` casts `res.json()` without parsing with the Zod schema (same pattern as the other web APIs, so only noting it).
- ⚪ `scripts/verify-club-rating.mjs` depends on `/v1/dev/sessions` and a default DB URL with credentials. That is fine for local use, but keep it out of CI.
- ⚪ The `dependency-cruiser.cjs` rules have no named rule for "profiles must not import rating or tournaments". It is only enforced through `no-circular` and `modules-only-via-index`. Spec AC-6 lists it as a critical test.

## Strengths

- Clean facade: `MEMBER_RATING_PORT` is declared in `profiles` and implemented by `home`'s `MemberPublicReadService`. There is no module cycle, `depcruise` is green, and `rating` is still the sole ledger writer.
- The hidden-member mask is applied consistently across the leaderboard, opponents and the Top 3. Admin viewers see real names, and `userId`/`membershipId` handling matches the spec.
- Delta uses the tournament-level latest run and falls back past tournaments where the member was dropped, which matches the spec's Assumed decision.
- `MemberRatingSummary` is always non-null with a safe fallback. Contracts are shared Zod schemas across home, profile and catalog.
- The web layer follows conventions: strings from i18n, an i18n test guarding against calling LCC rating "official FIDE/FShR", and shared `MemberRatingBlock`/`RatingRow`/`WdlBar` components.

## Test coverage

Configured (vitest). Server vitest runs for `rating`, `profiles` and `tournaments` pass (26 tests), as do the web `rating/format` tests. `pnpm depcruise` passes. The Elo domain and rating-outbox consumer have solid tests. For this slice, only `listLeaderboard` ordering and masking is tested, and its delta and history dependencies are mocked to empty values. Untested: `deltaForMember` and `attachHistoryDeltas`, `getMemberSummary`, cursor and paging, `listMemberHistory`, `getLatestPublishedTop3`, `MemberPublicReadService`, catalog detail extras and the hidden 404, the home facade, and the web S12/S13/S06 components. `scripts/verify-club-rating.mjs` is a manual check against a live API and does not substitute for tests. See the Major finding above.
