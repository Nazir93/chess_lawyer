# 0050 rationale

## Context

Spec 0045 closed S08/S09 chrome parity but left past list podium out of scope. Primitive `EventCardPast` already exists in `@lcc/ui`, yet S08 still uses `EventCard` with `past`. Home already shows one evening's top three via `getLatestPublishedTop3`. Members scanning «Прошедшие» still see upcoming like cards without results.

## Options considered

### Option 1: Enrich list DTO with `resultsTop` (chosen)

Add a short array on `EventListItem`, fill it in the existing past list path via a tournaments batch helper.

**Pros**: One request, Tracer Bullet through contracts → API → Mini App, same mask as home.

**Cons**: Slightly larger past list payloads.

### Option 2: Separate batch endpoint

List stays thin; client fetches podium for visible ids.

**Pros**: Smaller default list.

**Cons**: Extra round trip and client complexity for a fixed max of three rows.

### Option 3: Client only, reuse home recent

Show podium only when the card event id matches home `recentResults`.

**Pros**: No API change.

**Cons**: Only the latest evening gets a podium; fails the past tab goal.

## Rationale

Option 1 matches how list already carries `participantsPreview` and slim registration: enrich on the server for the tab that needs it. Tournaments remains the only standings owner; events calls a public batch method. Catalog masking stays in one place next to the home top3 logic.

## References

- Scope feature 52 in `docs/scope/stage2.md`
- Spec [0045](../0045-events-s08-s09-parity/index.md) follow up past podium
- Spec [0035](../0035-mvp-ui-polish/index.md) EventCardPast edge case
- Home top3: `TournamentsService.getLatestPublishedTop3`
