# Rationale: 0049 offered CTA on list cards

## Context

Spec 0046 made waitlist place visible on Home and list CTAs. Status `offered` still fell through to «Открыть», even though detail already shows the offer timer and accept/decline. Seat offers are time boxed (BR10). Missing the cue on the feed is a product gap named in 0046 Follow-up.

## Options considered

### Option 1: Slim `offerExpiresAt`, CTA opens detail (chosen)

Add expiry to the slim registration. Batch load pending offers. Change only the CTA label. Keep accept/decline on detail.

**Pros**: Matches the 0046 register and waitlist pattern (label honesty, click opens detail). Small contract change. No duplicate accept UX. No `offerId` on list surfaces.

**Cons**: Button says accept but does not accept until detail. Timer on the label is not live unless polished later.

### Option 2: Accept and decline on the card

Put `offerId` on the slim DTO and wire card buttons to the existing accept/decline APIs.

**Pros**: One tap accept from Home.

**Cons**: Needs decline or confirm UX on a compact card; duplicates `RegistrationActions`; higher risk of mis tap; larger client change.

### Option 3: Copy only, no DTO change

Hardcode «Место предложено» from status alone.

**Pros**: Zero API change.

**Cons**: No deadline on the feed; BR10 urgency stays hidden until detail.

## Rationale

Option 1 is the smallest honest fix aligned with Home card navigation and with how «Записаться» already works. Expiry is the missing value; the pending seat offer row already holds it on detail. Batching mirrors the 0048 peers gate. Leaving accept on detail keeps one place for the timer and both actions.
