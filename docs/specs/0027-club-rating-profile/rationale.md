# Rationale: 0027 Club rating and player profile

## Context

Feature 22 writes `member_ratings` and append-only `rating_ledger`. Members still see stubs on home, profile, and catalog. Cross-check of the first draft found a real module cycle if `profiles` imported `rating` (`profiles → rating → membership → profiles`, and via `tournaments → profiles`).

## Options considered

### Option 1: profiles imports rating

**Pros**: Simple wiring in CatalogService.

**Cons**: Cycle with membership and tournaments; fails depcruise (0001 AC-4).

### Option 2: Dedicated S13 + `/v1/members/...` APIs

**Pros**: Matches TZ path names.

**Cons**: Two privacy surfaces; still needs a facade for cycles.

### Option 3: rating leaderboard + home facade for catalog/profile (chosen)

**Pros**: Keeps profiles free of rating/tournaments; reuses catalog mask; home already exists as a cycle breaker.

**Cons**: Facade owns more DTO assembly; TZ paths differ (`/v1/ratings`).

## Rationale

Option 3 is the only cycle-safe shape on the 0001 map. Tournament-level latest run for Δ matches the store after append-only rebuilds and fixes the “dropped member keeps stale personal max” gap. Masking hidden members on S12 preserves Q03 without emptying the club table. History caps keep standings recompute acceptable at club scale.

## Cross-check fixes applied

- Facade instead of profiles→rating
- home + rating + tournaments for recentResults
- Tournament-level latest run for Q30
- History API on tournaments; Δ on tournament header only
- Cursor/rank/limit; LEFT JOIN fallback 1200
- S12 privacy mask; opponent labels via profiles helper
- Single `membershipReadHome` policy; shared `MemberRatingSummary`

## References

- Scope: `docs/scope/chess.md` feature 23
- Specs: `0001`, `0021`, `0020`, `0025`, `0026`
- TZ S06/S12/S13; Q04; Q30
