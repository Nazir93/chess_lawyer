# 0075. S10 registration waitlist offer UX

**Date**: 2026-12-14
**Status**: In Progress

## Summary

Member registration, waitlist, and seat offer APIs already work. This slice clarifies S10 states on the event card and dock: registered, waitlisted, offered, expired, and full, with Russian errors and short paths from Home.

## Context

Specs 0015 and 0016 delivered the domain. Feature 76 closes the UX gap against screen map S10.

## Requirements

**Acceptance criteria**:

- **AC-1**: Event detail and list CTAs show distinct copy for registered, waitlisted (with position when known), offered (with accept or decline), offer expired, and event full or waitlist open.
- **AC-2**: After register or waitlist join, an inline confirmation appears without leaving the event context.
- **AC-3**: Capacity and offer expiry errors use existing API codes mapped to Russian i18n.
- **AC-4**: No new endpoints. Path from Home to CTA stays ≤3 taps.
- **AC-5**: screen map S10 updated; typecheck green.

## Decision

**Chosen option**: UI polish in `apps/web/src/features/events/` on existing APIs.

**Implementation skills**: `develop` · `telegram-miniapps`

## Feature design

Reuse registration and waitlist responses. Value sources: registration status fields and offer expiry from existing DTOs.

## Build plan

1. CTA and dock state matrix + i18n, **AC-1**, **AC-3**
2. Inline confirmation toast or banner, **AC-2**
3. screen map + tests, **AC-4**, **AC-5**

## Consequences

Thin UX slice; domain unchanged.

## Follow-up

- [ ] Live verify of waitlist path when staging login available
