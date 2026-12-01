# Rationale: 0045 S08/S09 visual parity

## Context

Spec 0041 closed the shell and Home feed (Milestone A) and deferred S08/S09 layout to Milestone B. Data and cards for events already landed in 0035–0040 and 0043. The remaining gap is chrome and section rhythm: the calendar list still omits the inbox bell, uses muted loading text, keeps inline filter chips instead of the design-system sheet, and the detail screen mixes bare paragraphs with Home-style cards.

## Options considered

### Option 1: Client chrome + section rhythm (chosen)

Wire bell, skeletons, FilterSheet, status badges, and home-card sections. No API.

**Pros**: Matches scope Done when; ships without rating DTO work; reuses `@lcc/ui`.

**Cons**: Standings still miss rating from ref 10.

### Option 2: Include standings rating in the same slice

Extend standings DTO with current LCC rating.

**Pros**: Closer to ref 10.

**Cons**: Touches tournaments/rating seams; enlarges the slice beyond visual parity.

### Option 3: Only FilterSheet

**Pros**: Tiny diff.

**Cons**: Leaves the loudest shell regressions (no bell, muted loading, uneven S09).

## Rationale

Milestone B was always the visual follow-up to 0041. Keeping it client-only preserves Tracer Bullet speed and avoids mixing a rating API into a layout slice. Rating on standings stays an explicit follow-up once product wants that DTO cost.
