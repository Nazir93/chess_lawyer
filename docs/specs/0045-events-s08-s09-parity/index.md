# 0045. Паритет S08/S09 по рефам (Milestone B)

**Date**: 2026-12-01
**Status**: Accepted

## Summary

Список мероприятий (S08) и карточка (S09) приводятся к той же оболочке и ритму блоков, что уже есть на Home после спеки 0041: колокол в шапке, скелетон при загрузке, фильтр типов через sheet из `@lcc/ui`, статусный бейдж на upcoming при необходимости, секции детали в `home-card`. Без новых API и без рейтинга в строках таблицы (это отдельный follow-up).

## Requirements

**User stories**:

- Как член, на календаре я вижу колокол с непрочитанными, как на главной.
- Как член, при загрузке списка я вижу скелетоны карточек, а не только текст «загрузка».
- Как член, тип фильтра открывается в нижнем sheet, а не только строкой чипов.
- Как член, на карточке мероприятия описание, карта и действия лежат в тех же секциях, что итоги после вечера.

**Acceptance criteria**:

- **AC-1**: S08 list `AppHeader` передаёт `onBell` и `unreadCount` (как S09 detail и Home).
- **AC-2**: Пока `loading` на S08 list, рендер ≥1 `SkeletonEventCard` из `@lcc/ui` (вместо единственного `p.muted`).
- **AC-3**: Фильтр типа на S08: кнопка открывает `FilterSheet`; опции те же (`all` / club_night / rapid / blitz / lecture); выбор закрывает sheet и обновляет список. Горизонтальные chips можно убрать или оставить как secondary; primary UX = sheet.
- **AC-4**: Upcoming list показывает `Badge`/`statusSlot` когда статус не «обычный open published» (как минимум `registration_closed` и `cancelled`; past tab без регрессии).
- **AC-5**: S09: блоки map link, description, standings CTA (если есть), registration / ICS обёрнуты в `section.home-card` с `home-section-label` (как completion / evening / standings). Пустые блоки не рисуются.
- **AC-6**: S09 no-shows: список в `home-card` с `home-standings` / row-подобным markup (имя на строке), не сырой `ul.event-list` без секции.
- **AC-7**: Только `apps/web` (+ i18n при новых ключах); без изменений `@lcc/contracts` / server. Typecheck + depcruise зелёные. Строки в `@lcc/i18n`.

## Decision

**Chosen option**: Client-only Milestone B: chrome + section rhythm на существующих DTO; FilterSheet для типа; skeleton loading; no standings rating API.

**Implementation skills**: `develop` UI guide · `@lcc/ui`

## Feature design

### Scope boundaries

| In                                   | Out                                         |
| ------------------------------------ | ------------------------------------------- |
| S08 header bell                      | Rating/avatar on `StandingsRow` (needs API) |
| SkeletonEventCard loading            | Histogram / scatter (0040 follow-up)        |
| FilterSheet for type filter          | Top-3 snippet on past list cards            |
| Status badge on upcoming when needed | Whole-card tap navigation                   |
| S09 home-card sections for pre/post  | MyEventsScreen (S11) rewrite                |
| No-shows row chrome                  | New endpoints / OpenAPI                     |

### UX surface

| Surface      | Change                                                                  |
| ------------ | ----------------------------------------------------------------------- |
| S08 header   | `onBell` + `unreadCount`                                                |
| S08 loading  | `SkeletonEventCard` ×2                                                  |
| S08 filter   | Trigger + `FilterSheet` with radio/pressable options                    |
| S08 cards    | `statusSlot` when status ∈ {registration_closed, cancelled} on upcoming |
| S09 body     | About / venue / actions sections as `home-card`                         |
| S09 no-shows | `home-card` + standings-like list                                       |

### Key invariants

- CTA / hostName / cover / preview behaviour from 0043/0036 unchanged.
- No new server modules or Zod fields.
- TabBar and dark Emerald shell from 0041 unchanged.

### Critical test scenarios

| Scenario                      | Expected                         | AC   |
| ----------------------------- | -------------------------------- | ---- |
| List header with unread       | Bell visible; click calls onBell | AC-1 |
| Loading true                  | Skeleton cards in DOM            | AC-2 |
| Open filter, pick rapid       | Sheet closes; list refetch path  | AC-3 |
| Upcoming registration_closed  | Badge shown                      | AC-4 |
| Detail with description + map | Both inside home-card sections   | AC-5 |
| Completed with noShows        | Section + row names              | AC-6 |

## Build plan

Tracer Bullet: list chrome first, then detail sections.

1. [x] S08 AppHeader bell + SkeletonEventCard loading → **AC-1**, **AC-2**
2. [x] FilterSheet type filter + i18n → **AC-3**
3. [x] Upcoming status badge → **AC-4**
4. [x] S09 section cards + no-shows chrome → **AC-5**, **AC-6**
5. [x] Typecheck / depcruise (+ light component test if cheap) → **AC-7**

## Consequences

**Positive**: S08/S09 feel like the same product as Home without waiting for rating-on-standings API.

**Negative / tradeoffs**: FilterSheet is an extra tap vs always-visible chips; standings still omit rating under the name (ref 10 incomplete).

**Neutral**: Past-card top podium remains follow-up.

## Follow-up

- [x] Feature 48: waitlist position on card CTA copy → [0046](../0046-waitlist-card-position/index.md)
- [x] Standings row rating (+ optional avatar) → [0051](../0051-standings-row-rating/index.md)
- [x] Milestone C: S12 / S13 / S15 parity → [0047](../0047-s12-s13-s15-parity/index.md)
- [x] Past list EventCardPast / top-3 snippet → [0050](../0050-past-eventcard-snippet/index.md)

## Rationale

See [rationale.md](./rationale.md).
