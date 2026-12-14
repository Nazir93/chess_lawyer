# 0074. A08 results entry desk polish

**Date**: 2026-12-14
**Status**: In Progress

## Summary

Admin already enters games, imports CSV, and runs validate, submit, and publish (feature 21 / spec 0025). This slice upgrades the desk so rounds and standings sit beside entry the way refs and S09 expect: round filters, richer standings preview, clearer status, phone friendly rows. No new tournament domain rules. Pairing stays deferred.

## Context

Feature 75 asks for a usable results desk next to the final table, not raw JSON. The backend pipeline is Accepted. Gaps are UX: flat game list without round focus, standings preview thinner than member S09, weak mobile polish, CSV as a textarea without row level errors, and stale screen map copy that still says «нет ввода».

## Requirements

**User stories**:

- As an organizer, I want to enter and edit games by round on a phone at the venue, so I finish a tour without a laptop.
- As an organizer, I want standings beside the form with place, name, points, WDL, and rating when present, so I see the table while I type.
- As an admin, I want clear status and what validate, submit, and publish will do (including that edit after publish resets to draft), so I do not fear the buttons.

**Acceptance criteria**:

- **AC-1**: Results page keeps existing `PUT games`, import, validate, submit, publish. No new tournament status values. Pairing UI still absent with existing deferred copy.
- **AC-2**: Game list supports filter or tabs by round (derived from `round` on games). Empty round shows empty state. Adding a game defaults `round` to the active filter.
- **AC-3**: Standings preview reuses `@lcc/ui` standings row patterns where practical: place, avatar or initial, name, points, WDL; show rating under name when the admin detail already provides it. Top 3 get medal treatment matching S09 tokens. No new charts required in this slice.
- **AC-4**: Layout works at 390px width: game rows stack, primary actions remain reachable, no horizontal page scroll for the main desk.
- **AC-5**: Status banner explains current tournament status and that saving games after publish returns the tournament to draft (existing server behavior). CSV import shows server issue messages per row when the API returns them; file input may wrap the existing textarea path (read file → textarea or direct import body).
- **AC-6**: i18n only; screen map A08 and gap log updated to «ввод есть, polish 75». typecheck and focused tests green.

## Options considered

### Option 1: Leave as feature 21

**Pros**: no work. **Cons**: feature 75 Done when unmet; refs stay stale.

### Option 2: Admin UI polish on existing APIs (chosen)

Enhance `ResultsPage` and CSS only; reuse contracts and tournaments service.

**Pros**: low risk, matches scope. **Cons**: no per game correct endpoint (bulk PUT remains).

### Option 3: New round APIs and per game PATCH

**Pros**: cleaner concurrency. **Cons**: scope creep; bulk PUT already correct under 0025.

## Decision

**Chosen option**: Option 2.

**Implementation skills**: `develop` (`.agents/skills/develop/`) · `tdd` (`.agents/skills/tdd/`)

## Rationale

The missing piece is presentation. Shipping new write APIs would reopen a settled domain for a desk that already works.

## Feature design

**Data model sketch**: unchanged tournament and games tables.

**API surface**: existing admin tournament endpoints only.

**Value sourcing**:

| Action            | Value                  | Source                                                                                        |
| ----------------- | ---------------------- | --------------------------------------------------------------------------------------------- |
| Round tabs        | distinct round numbers | Client derive from `games[].round` plus at least rounds 1…N from tournament.rounds when known |
| Standings preview | rows                   | Existing admin tournament detail / standings payload already loaded by ResultsPage            |
| Status banner     | status string          | Tournament admin detail status field                                                          |
| CSV issues        | messages               | Existing import/validate error payload fields already returned by API                         |

**Security model**: unchanged `eventsManage` / tournament admin policies from 0025.

**Critical test scenarios**:

- Filter round 2 → only round 2 games, verifies **AC-2**
- Standings shows points after save preview refresh, verifies **AC-3**
- Narrow viewport no page overflow on desk, verifies **AC-4**
- Publish then save games → status draft banner, verifies **AC-5**

## Migration plan

**Strategy**: no migration needed

## Build plan

1. Round filter UI + default round on add, satisfies **AC-2**.
2. Standings preview parity with S09 row pieces, satisfies **AC-3**.
3. Status banner + CSV issues display + optional file input, satisfies **AC-5**.
4. Mobile CSS for game rows and actions, satisfies **AC-4**.
5. Docs screen map / gap log + i18n + tests, satisfies **AC-1**, **AC-6**.

## Consequences

**Positive**: A08 matches product expectation without domain churn.

**Negative / tradeoffs**: bulk replace on save remains; concurrent editors can overwrite.

**Neutral**: Feature 21 stays the domain owner; 0074 is UI only.

## Follow-up

- [ ] Per game PATCH / correct endpoint if concurrent org desks become a real pain
- [ ] Charts on A08 stay under evening analytics features, not 75

## References

**Project sources**:

- Spec 0025 tournaments results
- `docs/scope/stage2.md` feature 75
- `apps/admin/src/features/results/ResultsPage.tsx`
- Member S09 standings UI in `apps/web`
