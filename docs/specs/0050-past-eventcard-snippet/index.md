# 0050. Past list EventCardPast and top-3 snippet

**Date**: 2026-12-05
**Status**: Accepted

## Summary

On the Events calendar past tab, completed tournaments with published standings show a short top three podium on the card. Club nights without results and cancelled evenings keep a past card without a podium. Names follow catalog visibility. My events past list stays out of this slice.

## Requirements

**User stories**:

- As a member on S08 «Прошедшие», I want past cards to look and read differently from upcoming, so I can scan finished evenings.
- As a member, I want a short top three on a finished rated evening when results are published, so I see the podium without opening every card.
- As a member with a hidden catalog profile, I must not leak my real name on someone else's past card snippet.

**Acceptance criteria**:

- **AC-1**: Past tab (`GET /v1/events?tab=past`) list items may include `resultsTop`: array of 0 to 3 `{ place, displayName, points }`. Set only when the event is `completed`, has a tournament, and standings are published or corrected. Otherwise `resultsTop` is empty or omitted as `[]` (never partial invent). Upcoming tab always `[]` or omit the same empty contract (prefer always present as `[]` for a stable Zod shape).
- **AC-2**: Batch load top three for all past list event ids in one tournaments module call (no N+1 per card). Skip work when the page has no eligible events.
- **AC-3**: `displayName` uses the same catalog mask as home recent results (`isListedInCatalog` / hidden label). Points are standings points numbers.
- **AC-4**: S08 past tab renders `EventCardPast` (or `EventCard` with `past`) and, when `resultsTop.length > 0`, shows up to three medal rows (reuse `StandingsRow` or equivalent compact rows). No register CTA. Empty podium: card still past styled (badge, no seats CTA).
- **AC-5**: Cancelled past events: no podium. Club night / completed without published standings: no podium. Card tap still opens detail.
- **AC-6**: MyEvents past tab unchanged. Home `recentResults` unchanged. No new Nest module. typecheck, OpenAPI if contracts change, depcruise green. Unit tests for list enrichment mask and empty cases.

## Decision

**Chosen option**: Enrich `EventListItem` with `resultsTop` on list (especially past); wire `EventCardPast` + compact podium on S08 past only.

**Implementation skills**: `nestjs-feature` · `telegram-miniapps` · `tdd`

## Feature design

### Scope boundaries

| In                                                         | Out                                      |
| ---------------------------------------------------------- | ---------------------------------------- |
| `resultsTop` on `EventListItemSchema`                      | MyEvents past redesign                   |
| Batch top3 via `tournaments` public API into `events` list | Standings rating on rows (feature 53)    |
| S08 past `EventCardPast` + podium UI                       | New tables / migrations                  |
| Catalog name masking                                       | Live refresh of podium without list pull |

### Data model sketch

No new tables. Derived read model:

- Source: published/corrected tournament standings for `event_id` (existing games + `computeStandings` path, same as home top3).
- Contract addition on list item: `resultsTop: Array<{ place: number; displayName: string; points: number }>` (max 3).

### API surface

| Endpoint     | Method | Key inputs     | Key outputs                 | Auth   | Key errors |
| ------------ | ------ | -------------- | --------------------------- | ------ | ---------- |
| `/v1/events` | GET    | `tab=past`     | items with `resultsTop`     | member | existing   |
| `/v1/events` | GET    | `tab=upcoming` | items with `resultsTop: []` | member | existing   |

No new routes. Enrichment inside existing list.

### Value sourcing

| Action / display   | Value               | Source                                                     |
| ------------------ | ------------------- | ---------------------------------------------------------- |
| podium places 1..3 | place, points       | standings for published/corrected tournament of that event |
| podium name        | displayName         | profiles display name if catalog listed, else hidden label |
| empty podium       | `[]`                | no tournament, not published, cancelled, or upcoming tab   |
| past card chrome   | past / no CTA       | `EventCardPast` or `past` prop                             |
| status badge       | completed/cancelled | existing statusSlot on past tab                            |

### Authz / security

- Same member matrix as current event list (`MatrixPolicy` event list).
- Never expose hidden catalog members' real names in `resultsTop` (AC-3).
- No other members' PII beyond place, masked name, points.

### Critical test scenarios

| Scenario                             | Expected                    | AC    |
| ------------------------------------ | --------------------------- | ----- |
| past completed + published standings | `resultsTop` length 1..3    | 1,2,4 |
| past club night without tournament   | `resultsTop` []             | 1,5   |
| past cancelled                       | `resultsTop` []             | 5     |
| upcoming tab                         | `resultsTop` []             | 1     |
| catalog hidden member in top3        | hidden label, not real name | 3     |
| batch of many past events            | one tournaments batch call  | 2     |
| MyEvents past                        | unchanged UI                | 6     |

## Build plan

1. [x] Contracts: add `resultsTop` to `EventListItemSchema` (default empty array); OpenAPI → **AC-1**
2. [x] Tournaments: public batch `getPublishedTop3ByEventIds(eventIds)` (reuse standings + catalog mask); tests → **AC-2, AC-3**
3. [x] Events list enrichment for `tab=past` only (or always empty on upcoming); skip when none eligible → **AC-1, AC-2, AC-5**
4. [x] UI: optional podium slot on `EventCard` / `EventCardPast`; wire S08 past; i18n if needed → **AC-4, AC-5**
5. [x] typecheck / contracts:openapi / depcruise + unit tests → **AC-6**

## Migration plan

**Strategy**: no migration needed (DTO + read enrichment only).

**Rollback**: revert deploy; clients ignore unknown fields if old, new clients tolerate missing until roll forward.

**Risks**: list latency if batch is naive; mitigate with one query path and skip when no eligible ids.

## Consequences

**Positive**: Past tab matches the product intent from 0045 follow up without opening every detail. Reuses home top3 masking rules.

**Negative / tradeoffs**: List payload grows slightly on past pages. Podium is a snapshot at list time, not live. `events` now depends on `tournaments` for this read (recorded in 0001); past list still has no pagination (CPU grows with history).

## Follow-up

- [x] Feature 53: standings row rating (+ optional avatar) on S09 → [0051](../0051-standings-row-rating/index.md)
- [x] Optional MyEvents past cards with the same snippet → [0054](../0054-myevents-past-podium/index.md)
- [x] Tick 0045 follow up «Past list EventCardPast / top-3 snippet» when this ships

## Rationale

See [rationale.md](./rationale.md).
