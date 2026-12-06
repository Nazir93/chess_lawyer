# Rationale: 0046 waitlist card position

## Context

Spec 0043 put slim `myRegistration.status` on Home and list so the CTA could stop saying «Записаться» for waitlisted members. The button then said only «Открыть». Detail already shows «Вы в листе ожидания, место N». Members on the feed still could not see their place without opening the card. Spec 0043 Follow-up named this gap.

## Options considered

### Option 1: Add waitlistPosition to slim DTO (chosen)

Extend `EventListRegistrationSchema` with `waitlistPosition`. Map from the existing registration row. Change CTA label on Home and list.

**Pros**: One field; already stored; matches detail copy; no new queries.

**Cons**: Slightly wider list payload.

### Option 2: Fixed «В листе ожидания» without position

**Pros**: No contract change beyond copy.

**Cons**: Less useful; detail already has the number; product ask was the place.

### Option 3: Spots / meta line instead of CTA

**Pros**: Keeps CTA as «Открыть».

**Cons**: Easy to miss; EventCard CTA is the primary attention point.

## Rationale

The position already lives on the registration row used for enrichment. Surfacing it on the slim DTO and the CTA is the smallest honest fix for the 0043 follow-up without pulling offer timers onto the list.
