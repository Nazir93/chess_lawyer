# 0051. Standings row rating and avatar on S09

**Date**: 2026-12-05
**Status**: Accepted

## Summary

On S09 published standings each row shows the member LCC Rating under the name and an optional avatar. Names and avatars follow catalog visibility. Rating is loaded in one batch through a port so `tournaments` never imports `rating` (no Nest cycle).

## Requirements

**User stories**:

- As a member on S09, I want each standings row to show LCC Rating (and avatar when visible), so the table matches the product refs.
- As a member who hides from the catalog, I must not leak my real name or photo on someone else's standings view.

**Acceptance criteria**:

- **AC-1**: `TournamentStandingRowSchema` gains optional `rating` (`number` int) and optional `avatarUrl` (`string | null`). Absent or null means hide that chrome.
- **AC-2**: `GET /v1/events/:id/standings` fills `rating` via one batch (`listCurrentByMemberIds` semantics) for all standing member ids. Missing rating row → omit or null (UI hides).
- **AC-3**: `displayName` and `avatarUrl` use catalog mask (`isListedInCatalog`): visible → display name + avatar URL when file exists; hidden → hidden label, no `membershipNumber`, and `avatarUrl` null. LCC `rating` stays visible for hidden members (same as S12 leaderboard). Admin standings path may keep unmasked names if already admin only; member standings always mask.
- **AC-4**: Enrichment uses a DI port owned by `tournaments` (e.g. `STANDINGS_RATING_PORT`), implemented by the home facade or rating binding. No `tournaments` → `rating` Nest import. No N+1 profiles/rating queries.
- **AC-5**: `@lcc/ui` `StandingsRow` accepts optional `avatarSrc` and shows rating when provided; S09 wires `rating` and avatar. Medal / points / WDL unchanged.
- **AC-6**: typecheck, depcruise, OpenAPI regen if needed, unit tests for mask + batch port wiring. No new Nest module.

## Decision

**Chosen option**: Extend standing row DTO; enrich in `getStandings` via rating port + existing profiles batches; UI avatar on `StandingsRow`.

**Implementation skills**: `nestjs-feature` · `tdd` · `telegram-miniapps`

## Feature design

### Scope boundaries

| In                                              | Out                                       |
| ----------------------------------------------- | ----------------------------------------- |
| Member standings rating + avatar + catalog mask | Admin A09 redesign                        |
| `STANDINGS_RATING_PORT` + Home/global bind      | Delta / provisional flags on the row      |
| `StandingsRow` avatar + S09 wire                | Past list podium avatars (0050 untouched) |

### Data model sketch

No new tables. Read enrichment only.

### API surface

| Endpoint                   | Method | Change                                 |
| -------------------------- | ------ | -------------------------------------- |
| `/v1/events/:id/standings` | GET    | rows may include `rating`, `avatarUrl` |

### Value sourcing

| Value        | Source                                                      |
| ------------ | ----------------------------------------------------------- |
| rating       | `STANDINGS_RATING_PORT.listCurrentByMemberIds`              |
| displayName  | profiles names + `isListedInCatalog`                        |
| avatarUrl    | profiles avatar file id → `/v1/files/.../content` if listed |
| place/points | existing standings compute                                  |

### Critical test scenarios

| Scenario                      | Expected                       | AC    |
| ----------------------------- | ------------------------------ | ----- |
| published standings + ratings | each row rating set            | 1,2,5 |
| hidden catalog member         | masked name, avatar null       | 3     |
| no rating row for member      | rating omitted/null            | 2     |
| port not bound (null)         | standings still 200, no rating | 4     |
| batch called once per request | no N+1                         | 4     |

## Build plan

1. [x] Contracts: `rating` + `avatarUrl` on `TournamentStandingRowSchema` → **AC-1**
2. [x] `STANDINGS_RATING_PORT` in tournaments; Home/global provide via `RatingReadService` (no `TournamentsService` dep, avoids Nest cycle; not write-capable `RatingStore`) → **AC-4**
3. [x] `getStandings` enrich mask + rating + avatar (batch) → **AC-2, AC-3, AC-4**
4. [x] UI `StandingsRow` avatar; S09 wire → **AC-5**
5. [x] Tests + typecheck + depcruise → **AC-6**

## Consequences

**Positive**: S09 matches refs; catalog privacy aligned with leaderboard and past podium.

**Negative / tradeoffs**: Standing payload grows; port binding required at app bootstrap (Home global already exists).

## Follow-up

- [x] Optional rating Δ on standings row → [0053](../0053-standings-rating-delta/index.md)
- [x] Tick 0045 standings rating follow up when shipped

## Rationale

See [rationale.md](./rationale.md).
