# 0078. Shell and onboarding visual parity

**Date**: 2026-12-14
**Status**: In Progress

## Summary

S01–S05 and P01 already use Modern Heritage tokens and `shell--auth`. This slice tightens splash, welcome, invite, application, status, and PWA login so they read as one product with S06+, without referral or extra tabs.

## Context

Feature 79; umbrella 0057 left these screens «частично» on the screen map.

## Requirements

**Acceptance criteria**:

- **AC-1**: Splash and welcome share one brand block rhythm with empty and error states.
- **AC-2**: Invite redeem and application flow use the same auth shell spacing and primary CTA weight as P01 login.
- **AC-3**: Application status screen has an explicit empty or waiting state; no dead ends.
- **AC-4**: No new product features (no referral, no fifth tab).
- **AC-5**: screen map S01–S05 and P01 updated to done or partially with honest note; styles parity test extended.

## Decision

**Chosen option**: CSS and markup pass on Bootstrap, InviteRedeem, ApplicationFlow, PWA login.

## Build plan

1. Auth shell spacing pass, **AC-1**, **AC-2**
2. Status empty or waiting, **AC-3**
3. screen map + parity test, **AC-4**, **AC-5**

## Consequences

Onboarding feels finished without reopening 0057 domain work.
