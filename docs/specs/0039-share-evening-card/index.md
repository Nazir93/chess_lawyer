# 0039. Share cards «мой вечер»

**Date**: 2026-11-30
**Status**: Accepted

## Summary

После завершённого турнира участник получает одну персональную карточку итогов (место, очки, событие) и может поделиться ей. Срез клиентский на S09, без нового Nest модуля. Данные из уже существующих EventDetail, standings и профиля.

## Requirements

**User stories**:

- Как член с результатом в таблице, на completed S09 я вижу карточку «мой вечер» со своим местом и очками.
- Как член, я делюсь карточкой текстом (и картинкой, если платформа умеет) без ручного копирования цифр.
- Как член без строки в standings, я не вижу чужую карточку.

**Acceptance criteria**:

- **AC-1**: На `status=completed` с турниром и строкой standings, совпадающей с `MeResponse.membershipNumber`, web показывает `ShareEveningCard` (бренд клуба, имя, место из N, очки, venue/date/regulation).
- **AC-2**: Кнопка «Поделиться» отдаёт текст через Web Share API или clipboard; при поддержке `canShare({ files })` дополнительно PNG с canvas. Без новых `/v1` путей.
- **AC-3**: Нет совпадения membershipNumber → секция скрыта. Club night без турнира / empty standings → скрыта.
- **AC-4**: Строки только `@lcc/i18n`; UI примитив в `@lcc/ui`; typecheck/depcruise green. Бренд Lawyer Chess Club, не VibeChess.

## Decision

**Chosen option**: One summary card on S09, compose from existing DTO; match self via membershipNumber; optional rating Δ from catalog self history when loaded.

**Assumed**: Carousel of many card variants and «лучшая победа» out of slice. Rating old→new omitted if only Δ available. Screenshot friendly CSS card is enough when file share fails.

**Implementation skills**: `telegram-miniapps`

## Feature design

### Scope boundaries

| In                             | Out                               |
| ------------------------------ | --------------------------------- |
| ShareEveningCard in `@lcc/ui`  | Multi card carousel (реф 10 dots) |
| S09 section + share action     | Best win opponent name            |
| Match self by membershipNumber | New Nest/rating endpoints         |
| Text share + optional PNG      | Club chat publish (Q14)           |

### Data sources

- `EventDetail` venue, startAt, regulation, title, status
- `TournamentStandingsResponse.standings` row matched by `membershipNumber === MeResponse.membershipNumber`
- `MeResponse.displayName` (+ optional avatar from `/v1/me/profile`)
- Optional: `CatalogMemberDetail.tournamentHistory` item for `eventId` → `ratingDelta`

### Critical test scenarios

| Scenario                      | Expected                            | AC   |
| ----------------------------- | ----------------------------------- | ---- |
| Completed + own standings row | Card visible with place/field       | AC-1 |
| Share pressed                 | Text contains place and event title | AC-2 |
| No membership match           | Section absent                      | AC-3 |
| Published event               | Section absent                      | AC-3 |

## Build plan

1. [x] `@lcc/ui` ShareEveningCard + CSS tokens → **AC-1**, **AC-4**
2. [x] i18n keys + web S09 wire (me + standings match) → **AC-1**, **AC-3**
3. [x] Share helper (text / clipboard / optional PNG) + unit test → **AC-2**
4. [x] typecheck/depcruise → **AC-4**

## Consequences

**Positive**: Retention hook from реф 07 without infra; reuses standings.

**Negative / tradeoffs**: One card only; Δ may be missing without extra catalog fetch.

## Follow-up

- [ ] Multi variant cards / best win
- [ ] Telegram `shareMessage` when Bot API surface is ready
- [ ] Server rendered OG image for deep links

## Rationale

See [rationale.md](./rationale.md).
