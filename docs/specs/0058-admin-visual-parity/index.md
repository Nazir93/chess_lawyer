# 0058. Visual parity · admin (Phase G)

**Date**: 2026-12-08
**Status**: In Progress

## Summary

Bring the admin panel (`apps/admin`, A01–A11) into the same Modern Heritage visual family as the member Mini App/PWA after feature 58 / spec 0057. Composition and density first; keep Emerald / Champagne / Ivory / Graphite tokens. No VibeChess brand, faces, or copy. No new APIs. Admin stays compact (`data-density="compact"` per design.md).

## Requirements

**User stories**:

- As an admin or organizer, the panel feels like the same club product as the member app (type, buttons, surfaces), not a separate prototype with mixed fonts and raw controls.
- As staff on a phone, applications (A03) and check-in (A07) remain usable (touch targets, stacked layout).

**Acceptance criteria**:

- **AC-1**: Surfaces A01–A11 (login/2FA, shell, dashboard, applications, leads, members, invites, venues, events/create+check-in, results, rating, content, audit/settings) are covered by phased verify notes; each phase ticks screens in `verify.md`.
- **AC-2**: Prefer `@lcc/ui` primitives (`Button`, `TextField`, `TextArea`, `Select`, badges/tables where they fit) and theme tokens; remove ad hoc hex (`#fff`, `#9b1c1c`, `#b45309`) from admin CSS/features.
- **AC-3**: Type uses Montserrat UI + Source Serif 4 display (same as member); drop Cormorant / Segoe as body defaults in admin.
- **AC-4**: A06 create-event form rhythm follows refs 23–30 composition only (toggles, capacity, venue, datetime, control); do not add out-of-scope formats (arena/960/bughouse) or fee UX.
- **AC-5**: Russian strings stay in `@lcc/i18n`; `pnpm --filter @lcc/admin typecheck` and `pnpm depcruise` green; targeted CSS/i18n tests for new shared admin chrome.
- **AC-6**: Out of Done when: Q33 real logo/photos; member app changes; new admin product features.

## Decision

**Chosen option**: Phased CSS + primitive adoption in `apps/admin` (+ shared token/type wiring already in `@lcc/ui`). One child feature under Stage 2 (59), separate from 0057 Done when.

**Implementation skills**: (UI) enhance existing screens · reuse `@lcc/ui` from member parity

**Assumed**: Refs 23–30 + design.md + member 0057 patterns are enough; screens without refs (most of A01–A05, A07–A11) invent layout from shell/list/form patterns already used on member auth/events, not a new design system.

## Structure

| Phase  | Surfaces                                                                               | Primary refs / source      |
| ------ | -------------------------------------------------------------------------------------- | -------------------------- |
| **G1** | A01 auth/2FA, AdminShell header/nav, compact density                                   | design.md, member shell    |
| **G2** | Dashboard + list pages (applications, leads, members, invites, venues, content, audit) | density / tables / filters |
| **G3** | A06 events create form + A07 check-in chrome                                           | 23–30, 11                  |
| **G4** | Results, rating, cross-page polish, mobile stack                                       | design.md                  |

## Feature design

### Scope boundaries

| In                                       | Out                                  |
| ---------------------------------------- | ------------------------------------ |
| Layout, type, spacing, buttons, tables   | New endpoints or RBAC changes        |
| Wire `@lcc/ui` controls where drop-in    | Pixel clone of VibeChess create-game |
| Token-only colors; compact admin density | Q33 assets; member Mini App edits    |

### Method (every phase)

1. Diff live admin screen vs member parity primitives / refs (A06).
2. Replace global raw `button`/`input` styling with `@lcc/ui` or scoped admin classes on tokens.
3. Define missing CSS for classes already used in TSX (`admin-panel`, `admin-filters`, `stack`, …).
4. Phone check for A03/A07 (<720px single column already exists; ensure 44px targets).
5. Typecheck + targeted tests + depcruise.

### Value sourcing

| Value           | Source                                 |
| --------------- | -------------------------------------- |
| Color / type    | `packages/ui` theme + design.md        |
| A06 composition | refs 23–30 (+ 11 for no-show list cue) |
| Copy            | `packages/i18n` only                   |
| Behavior        | Existing admin features / contracts    |

## Build plan

1. Enroll feature 59; accept this spec.
2. **G1** — auth + shell + fonts/tokens (satisfies AC-2, AC-3 partial).
3. **G2** — list/dashboard chrome (AC-1 partial, AC-2).
4. **G3** — events create + check-in (AC-4).
5. **G4** — results/rating polish + mobile spot check (AC-1, AC-5).
6. Fill `verify.md`; deploy `admin:sslip` when SSH available.

## Consequences

**Positive**: Admin matches club brand; less one-off CSS; phone-ready A03/A07.

**Negative**: Large surface; must not reopen product scope while restyling forms.

**Migration**: Client CSS/JSX only; no API migrations.

## Follow-up

- [ ] Q33 logo in admin header once delivered
- [ ] Optional shared `AdminTable` / `AdminPanel` primitives in `@lcc/ui` if duplication remains after G4

## Rationale

See [rationale.md](./rationale.md).
