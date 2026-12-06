# Rationale: 0044 Home upcoming events

## Context

Spec 0041 shipped Home as a card feed but the API still returned a single `sections.nextEvent`. Spec 0043 fixed CTA truthfulness on that one card. Reference screens 04/05/12 show a short stack of upcoming meetings on the home feed. Without a multi-item Home payload, the product still looks like a stub next to the calendar screen.

## Options considered

### Option 1: Replace `nextEvent` with `upcomingEvents[]` cap 3 (chosen)

Drop the nullable single field. Home is the only consumer. Cap three nearest published (and registration_closed) events.

**Pros**: Clean contract; one enrichment path; matches the compact reference feed.

**Cons**: Breaking JSON for any external Home client (none outside this monorepo).

### Option 2: Keep `nextEvent` and add `upcomingEvents`

**Pros**: Soft migration.

**Cons**: Duplicate enrichment and OpenAPI noise for a single app.

### Option 3: Home calls member events list with `limit`

**Pros**: No Home DTO change.

**Cons**: Couples Home to list filters/tabs; heavier payload and wrong empty semantics.

## Rationale

Home already owns a dedicated facade field. Replacing the single card with a capped array is the smallest honest step toward the reference feed while keeping S08 as the full calendar. Cap 3 is a product constant for this slice; promoting it to a business rule can wait until someone asks to tune it.
