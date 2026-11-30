# Rationale: 0039 Share evening card

## Context

Findings and Deferred list share cards «мой вечер» (реф 07) as stage 2 retention. S09 now has organizers, no shows and standings. The remaining gap is a personal share surface. VPS and trainers stay parked.

## Options considered

### Option 1: Server rendered PNG / OG image

**Pros**: Consistent pixels; deep link previews.
**Cons**: New files module path, storage, CPU; overkill for tracer.

### Option 2: Client card + Web Share (chosen)

**Pros**: No API; works on local Docker; matches Mini App / PWA share.
**Cons**: PNG quality depends on canvas; some clients text only.

### Option 3: Full carousel of 10 card templates

**Pros**: Closest to VibeChess реф.
**Cons**: Needs best win, rating arc, copy variants; content and product decisions.

## Rationale

Option 2 is the Tracer Bullet. Membership number match avoids inventing `myStanding` on the API. Catalog history for Δ is optional and stays behind the same privacy rules as the catalog.
