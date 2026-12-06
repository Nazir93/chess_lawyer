# 0051 rationale

## Context

Spec 0045 deferred rating under the standings name because the DTO and API did not carry it. `StandingsRow` already has an optional `rating` prop unused on S09. `rating` already depends on `tournaments`, so a direct Nest import the other way would cycle. The project already breaks such cycles with ports (`MEMBER_RATING_PORT` via global `HomeModule`).

## Options considered

### Option 1: Port + enrich getStandings (chosen)

Add a slim rating batch port on tournaments, bind from Home/Rating, enrich member standings with catalog mask and avatar.

**Pros**: Matches existing cycle break pattern; one endpoint stays the source for S09.

**Cons**: Another Symbol token to wire.

### Option 2: Move standings HTTP to home facade

**Pros**: Facade already imports both modules.

**Cons**: Relocates a stable public path; larger churn.

### Option 3: Client fetches rating separately

**Pros**: No server edge change.

**Cons**: N+1 or second round trip; PII rules easy to get wrong on the client.

## Rationale

Option 1 keeps `/v1/events/:id/standings` as the single S09 source and reuses the proven port pattern from profiles/home.

## References

- Scope feature 53
- Specs 0045, 0047, 0050 follow ups
- `MEMBER_RATING_PORT` / `HomeModule`
