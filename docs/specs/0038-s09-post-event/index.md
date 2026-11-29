# 0038. S09 после завершения: организатор, неявки, итоги

**Date**: 2026-11-30
**Status**: Accepted

## Summary

На карточке завершённого мероприятия (S09) по ТЗ нужны организатор, список неявок (Q28) и краткие итоги. Сейчас standings есть, но неявок и организатора на member detail нет; `hostName` на EventCard ошибочно несёт regulation. Срез закрывает пробел на local API без VPS.

## Requirements

**User stories**:

- Как член, на завершённом событии я вижу организатора и краткие числа (пришли / неявки).
- Как организатор или админ, я вижу полный список неявок с именами.
- Как обычный член с неявкой, я вижу только себя в списке неявок; чужие неявки скрыты (Q28).

**Acceptance criteria**:

- **AC-1**: `EventDetail` содержит `organizers: { displayName }[]` (из role grants organizer@event). Web: `EventCard` `hostName` = первый организатор (или пусто); regulation остаётся в meta (dateLine/placeLine), не в hostName.
- **AC-2**: `EventDetail.noShows: { displayName }[]` на completed: полный список если `checkin.verify` для события (орг/админ); иначе только текущий член при `myRegistration.status=no_show`; иначе `[]`. До completed — `[]`.
- **AC-3**: `completionSummary: { attendedCount, noShowCount } | null` — non-null только при `status=completed`.
- **AC-4**: Web S09: секция «Неявки» при `noShows.length>0`; строка итогов при `completionSummary`; typecheck/tests green.

## Decision

**Chosen option**: Enrich `getMember` EventDetail (one round trip). Filter no-shows server-side by Q28 using existing `checkin.verify` matrix.

**Assumed**: Games count stays via standings block (no tournaments→events import). Organizer names not catalog-masked (public role on the event). Aggregate `noShowCount` in `completionSummary` is visible to all members (names stay Q28-scoped).

**Implementation skills**: `nestjs-feature` · `tdd`

## Feature design

### API surface

| Endpoint             | Change                                               |
| -------------------- | ---------------------------------------------------- |
| `GET /v1/events/:id` | EventDetail + organizers, noShows, completionSummary |

### Auth model

Unchanged calendar read. No-show visibility via `MatrixPolicy.checkin.verify` for full list.

### Critical test scenarios

| Scenario              | Expected                      | AC   |
| --------------------- | ----------------------------- | ---- |
| Completed + organizer | organizers[0].displayName set | AC-1 |
| Member not no-show    | noShows []                    | AC-2 |
| Member is no-show     | noShows length 1 self         | AC-2 |
| Organizer viewer      | all no-shows                  | AC-2 |
| Completed summary     | attended/noShow counts        | AC-3 |

## Build plan

1. [x] Contracts Zod → **AC-1**…**AC-3**
2. [x] Server getMember enrich + tests → **AC-1**…**AC-3**
3. [x] Web S09 wiring + i18n → **AC-4**
4. [x] typecheck/depcruise → **AC-4**

## Consequences

**Positive**: S09 matches TZ; Q28 enforced on server.

**Negative / tradeoffs**: Extra queries on detail (organizers + participants on completed).

## Follow-up

- [ ] Share cards «мой вечер»
- [ ] Evening analytics charts (ref 08)
- [ ] Games count on summary via tournaments facade if product asks

## Rationale

See [rationale.md](./rationale.md).
