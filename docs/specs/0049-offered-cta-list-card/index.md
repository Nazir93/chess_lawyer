# 0049. CTA оффера места на карточке списка

**Date**: 2026-12-02
**Status**: Accepted

## Summary

When a member has a pending seat offer, Home and Events list cards show an honest CTA (accept copy, optionally with time left) instead of «Открыть». The slim list registration gains `offerExpiresAt` from the pending seat offer. The card still opens detail, where accept and decline already live. Detail behaviour stays unchanged.

## Requirements

**User stories**:

- As a waitlisted member who received a seat offer, I want the Home or list card to show that I can take the seat (and when the offer ends), so I do not miss it behind a generic «Открыть».
- As a member opening detail from that card, I still accept or decline with the existing timer and buttons.

**Acceptance criteria**:

- **AC-1**: Slim `EventListRegistrationSchema` includes `offerExpiresAt` (`string` datetime or `null`). Set only when status is `offered` and a pending seat offer exists; otherwise `null`. Non offered statuses keep `null`.
- **AC-2**: List and Home enrichment load pending offers in one batch for the caller's `offered` registrations (no N+1). Skip the query when none are offered.
- **AC-3**: `eventCardCtaLabel` for `offered` returns accept copy with coarse remaining time (hours and minutes, no seconds; BR10 default is hours) when `offerExpiresAt` is present and in the future. When expiry is missing or already past, use open detail copy (do not invite accept). Cancelled and completed still force open detail copy.
- **AC-4**: Card `onCta` keeps navigating to event detail (no accept or decline from the card). Detail offer UI and DTOs unchanged.
- **AC-5**: `waitlistPosition` rules from 0046/0048 unchanged. Admin list `myRegistration` stays null. Typecheck, OpenAPI regen if contracts change, depcruise green. Unit tests for CTA label and slim mapping.

## Decision

**Chosen option**: Extend slim DTO with `offerExpiresAt` only; honest CTA label; action opens detail.

**Implementation skills**: `nestjs-feature` · `telegram-miniapps` · `tdd`

## Feature design

### Scope boundaries

| In                                              | Out                                               |
| ----------------------------------------------- | ------------------------------------------------- |
| Slim `offerExpiresAt` on list/home registration | Accept/decline API from the card                  |
| Batch pending offer lookup                      | Putting `offerId` on the slim DTO                 |
| CTA label copy + i18n                           | Live per card countdown interval (optional later) |
| Home + Events upcoming cards                    | My events tab redesign                            |

### Value sourcing

| Action            | Value       | Source                                                      |
| ----------------- | ----------- | ----------------------------------------------------------- |
| slim status       | enum        | caller's registration row (already enriched)                |
| slim offerExpires | ISO\|null   | pending `seat_offers.expires_at` for that registration      |
| CTA label         | string      | `eventCardCtaLabel` + i18n; remaining from `offerExpiresAt` |
| CTA action        | navigate    | existing Home/Events `onCta` → detail                       |
| accept / decline  | detail only | existing `RegistrationActions` + `offerId` on full detail   |

### Key invariants

- Only the caller's offer expiry is exposed; never other members' offers.
- No `offerId` on list/home (prevents accidental accept without decline path).
- Detail `offerExpiresAt` / `offerId` paths untouched.
- Empty offered set → no seat_offers query.

### Critical test scenarios

| Scenario                      | Expected                          | AC  |
| ----------------------------- | --------------------------------- | --- |
| offered + pending expiresAt   | slim field set; CTA accept copy   | 1,3 |
| offered without pending row   | offerExpiresAt null; CTA fallback | 1,3 |
| waitlisted                    | offerExpiresAt null; waitlist CTA | 5   |
| no offered regs on page       | no batch offer query              | 2   |
| cancelled event while offered | open detail CTA                   | 3   |
| card click                    | opens detail (no accept call)     | 4   |

## Build plan

1. [x] Contracts: add `offerExpiresAt` to `EventListRegistrationSchema`; OpenAPI → **AC-1**
2. [x] Store batch pending offers by registration ids; service wire on list/home (+ my list cards if same slim) → **AC-1, AC-2**
3. [x] Domain/helper `toListRegistration` (or sibling) passes expiry; tests → **AC-1, AC-5**
4. [x] Web: i18n + `eventCardCtaLabel` offered branch + tests → **AC-3, AC-4**
5. [x] typecheck / contracts:openapi / depcruise → **AC-5**

## Consequences

**Positive**: Members see a time sensitive seat offer on the feed without opening every card.

**Negative / tradeoffs**: Slim DTO grows by one field. Card says «accept» but opens detail (same pattern as «Записаться» today). Remaining time on the label is snapshot at render, not a live tick unless a later polish adds it.

## Follow-up

- [ ] Optional live countdown on list cards
- [ ] Optional accept from card with confirm sheet (would need `offerId` on slim)

## Rationale

See [rationale.md](./rationale.md).
