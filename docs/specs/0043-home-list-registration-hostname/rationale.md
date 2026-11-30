# Rationale: 0043 Home/list registration and hostName

## Context

Spec 0041 assumed Home always shows «Записаться» because `GET /v1/home` had no registration field. Events list already branched on event status but not on the member's own registration. S09 already shows organizer as `hostName` from detail `organizers`; Home/list cards stayed blank. Members who already joined saw a misleading CTA.

## Options considered

### Option 1: Slim status on Home and list (chosen)

Add `myRegistration: { status } | null` and `hostName` to list and home DTOs. CTA: register only when published and status absent.

**Pros**: Matches the product ask; small payload; reuses organizer and registration stores.

**Cons**: Extra reads on list endpoints.

### Option 2: Home only

Fix only nextEvent.

**Pros**: Smaller diff.

**Cons**: Events list still wrong for registered members on published events.

### Option 3: Full MyRegistration on list

**Pros**: One shape everywhere.

**Cons**: Offer timers and ids on every card; more PII than needed for a label.

## Rationale

The misleading CTA is a trust issue on the two most used surfaces. A status only field is enough for the label matrix and keeps detail as the place for offer actions. Reusing the first organizer displayName keeps Home aligned with S09 without a second naming rule.
