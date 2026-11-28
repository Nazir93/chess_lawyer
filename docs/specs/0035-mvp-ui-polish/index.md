# 0035. MVP UI polish по рефам (S06 / S08–S09 / S12 / S13)

**Date**: 2026-11-29
**Status**: Accepted

## Summary

Экраны члена уже отдают данные, но выглядят как списки текста. Этот срез подключает готовые компоненты `@lcc/ui` (EventCard, StandingsRow, RatingRow, GameRow, Avatar) к существующим DTO на Home, Events, Rating и профиле/каталоге. Без новых Nest модулей и без обязательных новых полей API. Modern Heritage; без бренда VibeChess.

## Requirements

**User stories**:

- Как член, я узнаю мероприятие по карточке с обложкой (если есть) и понятным CTA, а не по голой строке текста.
- Как член, я читаю итоговую таблицу с медалями за 1–3 места и строками как в рефе.
- Как член, я вижу рейтинг с аватаром и цветным Δ, а историю партий карточками GameRow.

**Acceptance criteria**:

- **AC-1**: S06 блок ближайшего мероприятия рендерит `EventCard` (title, placeLine из venue или fallback, dateLine через `formatDateTime`, regulation/host в meta через существующие поля). Cover/avatars пустые, если DTO их не даёт. CTA ведёт в Events detail того же id. Empty nextEvent без изменений смысла.
- **AC-2**: S08 список мероприятий использует `EventCard` / `EventCardPast` по статусу; spotsLabel из registered/capacity (или i18n plurals.seats); cover из cover URL если уже есть на list item, иначе пустой cover slot. Тап по карточке / CTA открывает detail. Фильтры типа сохраняются.
- **AC-3**: S09 detail: если `venue.coverFileId` (или cover URL) резолвится через существующий file helper, показать cover на карточке шапки; standings table заменяется на список `StandingsRow` с medal tone для place 1–3; регистрация CTA остаётся primary Button. No-shows на member S09 **не** добавляем (Q28 / out).
- **AC-4**: S12 `RatingRow` показывает avatar когда `avatarUrl` есть (расширить props `RatingRow` additive: optional `avatarSrc` / `avatarName`); Δ через существующий `formatRatingDelta` с визуальным тоном (positive/negative/zero CSS class на delta). Period filter **не** строится.
- **AC-5**: S13 (MemberRatingBlock / catalog detail games): каждая партия через `GameRow` из доступных полей (opponentLabel, color, result, timeControl); missing Δ/opponent avatar → omit slots, не выдумывать. Tournaments list может остаться компактным списком или лёгким card; минимум games → GameRow.
- **AC-6**: Нет новых `/v1` путей и таблиц. Строки только i18n. Typecheck + depcruise green. Visual tokens Modern Heritage (`packages/ui`). Gallery screens that demo these components stay working.

## Decision

**Chosen option**: Wire existing `@lcc/ui` club primitives onto current web screens; additive optional props on `RatingRow` only if needed; no API expansion in this slice.

**Implementation skills**: `telegram-miniapps`

## Feature design

### Scope boundaries

| In                                    | Out                                           |
| ------------------------------------- | --------------------------------------------- |
| EventCard on S06 nextEvent + S08 list | Avatar stacks without DTO participantsPreview |
| StandingsRow medals on S09            | Member no-shows block (Q28)                   |
| Cover from existing venue/file fields | Scatter / histogram (refs 08–09)              |
| RatingRow avatar + delta tone         | Period / venue filters on S12                 |
| GameRow on S13 games                  | Share cards, seasons, trainers                |
| Optional micro CSS in ui theme        | New Nest modules / OpenAPI paths              |

### Data model sketch

No DB changes. Consume existing contracts:

- `HomeResponse.sections.nextEvent`
- Events list/detail (+ venue cover)
- Ratings list items (`avatarUrl`, delta)
- Catalog/profile game history rows

### API surface

| Endpoint | Change     |
| -------- | ---------- |
| _(none)_ | reuse only |

### Auth model

Unchanged: same screens, same membership gates.

### Value sourcing

| Value                                    | Source                                                                             |
| ---------------------------------------- | ---------------------------------------------------------------------------------- |
| Event title / start / venue / regulation | existing event / home DTOs                                                         |
| Cover URL                                | venue cover file id → existing `fileUrl` / events helper (if absent → empty cover) |
| Spots label                              | `registeredCount` + `capacity` → i18n                                              |
| Standings place/name/points/WDL          | existing standings DTO                                                             |
| Medal tone                               | place 1\|2\|3 → StandingsRow prop                                                  |
| Rating avatar                            | list item `avatarUrl` via fileUrl                                                  |
| Δ tone                                   | sign of delta number                                                               |
| GameRow fields                           | existing game history fields only                                                  |

### UX surface

1. Home nextEvent: one EventCard under Now section (or replacing plain article body).
2. Events list: stack of EventCards; keep filter chips.
3. Event detail: cover hero optional; standings as StandingsRow list; keep register/waitlist flows.
4. Rating: rows with avatar + green/red Δ.
5. Profile/catalog rating block: GameRow list.

### Failure & edge cases

- Missing cover → empty cover div (component default).
- Zero standings → existing empty copy.
- Avatar fetch fail → Avatar fallback initials if component supports, else omit src.
- Past events → EventCardPast / past prop, no register CTA.

### Critical test scenarios

| Scenario                  | Expected                        | AC   |
| ------------------------- | ------------------------------- | ---- |
| Home with nextEvent       | EventCard in DOM / role article | AC-1 |
| Events list               | EventCard per item              | AC-2 |
| Completed event standings | StandingsRow × N, place 1 medal | AC-3 |
| Rating row with avatarUrl | img or Avatar                   | AC-4 |
| Profile games             | GameRow × N                     | AC-5 |
| OpenAPI unchanged         | no new paths                    | AC-6 |

## Build plan

Tracer Bullet: wire one surface end to end, then thicken.

1. [x] Extend `RatingRow` (optional avatar) + delta tone class if missing; keep gallery → **AC-4**, **AC-6**
2. [x] Home S06 nextEvent → EventCard → **AC-1**
3. [x] Events S08 list + S09 cover/standings → EventCard + StandingsRow → **AC-2**, **AC-3**
4. [x] Rating S12 avatar+Δ; MemberRatingBlock games → GameRow → **AC-4**, **AC-5**
5. [x] i18n spots/labels as needed; typecheck/depcruise → **AC-6**

## Consequences

**Positive**: Large visual jump with low risk; reuses design system already paid for in feature 4.

**Negative / tradeoffs**: Cards without avatars/covers still look thinner than VibeChess refs until a later DTO slice; member no-shows stay admin/organizer only.

## Follow-up

- [ ] Enrich home/list DTOs with cover + participantsPreview (from spec 0035)
- [ ] Member visible no-shows when Q28 allows
- [ ] S12 period filter if product asks
- [ ] Feature 36 trainers

## Rationale

See [rationale.md](./rationale.md).
