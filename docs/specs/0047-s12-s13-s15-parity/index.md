# 0047. Паритет S12 / S13 / S15 (Milestone C)

**Date**: 2026-12-02
**Status**: In Progress

## Summary

Клубный рейтинг (S12), профиль игрока (S13) и мой профиль (S15) приводятся к ритму оболочки после 0041/0045: скелетоны на S12, секции `home-card` на S13 через общий `MemberRatingBlock`, PhotoUpload и сохранение языка на S15. Без новых rating API и без runtime locale `en` в этом срезе.

## Requirements

**User stories**:

- Как член, на S12 я вижу скелетоны при первой загрузке и EmptyState, когда список пуст.
- Как член, на S13 турниры и партии лежат в секциях `home-card`, как на Events после 0045.
- Как член, на S15 я загружаю фото через PhotoUpload и могу сохранить предпочтение языка `ru` | `en` (UI остаётся на русском до словаря Stage 2).

**Acceptance criteria**:

- **AC-1**: S12 (`RatingScreen`): при `loading && items.length === 0` рендер `SkeletonRow` ×6 из `@lcc/ui` (не единственный `p.muted`). Empty list (не loading, не error) → `EmptyState` с i18n. Load more: только disable кнопки, без скелетонов.
- **AC-2**: S12 сохраняет существующий `home-section-label` с `clubRating.countLabel` / `countLabelMore`. Disclaimer и load more без регрессии. Period / venue FilterSheet **out**.
- **AC-3**: В `features/rating/MemberRatingBlock.tsx` (S13 через `CatalogScreen`, S15 через `ProfileScreen`): списки турниров и партий каждый в `section.home-card` с `home-section-label`. Существующая stats card (`article.home-card`) без ломки. Пустые списки не рисуются (как сейчас). Stats/WDL card скрывается, когда `ratedGamesCount === 0 && tournamentsCount === 0`.
- **AC-4**: Без новых props у `GameRow`. Текущий mapping в `MemberRatingBlock` остаётся: `whiteName` / `blackName` из color + opponentLabel; `resultLabel` из score · timeControl; score pill снаружи; `deltaLabel` unset (DTO без per game Δ). Срез только оборачивает списки (AC-3).
- **AC-5**: S15 edit mode: блок аватара заменяется на `PhotoUpload` (`previewUrl` = `fileUrl(profile.avatarUrl)`). Hidden `<input type=file>` и существующие `onPickAvatar` / `onRemoveAvatar` остаются в `ProfileScreen`; `onPick` кликает input. Hero avatar на home профиля не интерактивен.
- **AC-6**: S15 language: `Mode = "language"` полноэкранно (`AppHeader` back + `home-card` с двумя строками «Русский» / «English» из i18n). Меню: `SettingsRow` с текущим значением в label. `PATCH /v1/me/settings` с `{ language }`. UI copy остаётся `ru` dictionary (нет runtime locale switch). Значение вне `ru|en` трактуется как `ru`. Ошибка PATCH → toast `profile.saveError`. Hint muted: язык интерфейса en появится позже.
- **AC-7**: S15 home: обернуть блок MetricTiles (рейтинг + номер) в `section.home-card` с `home-section-label` при необходимости; меню settings уже в card — без добавления третьей/четвёртой плитки (данных нет). Hero без ломки.
- **AC-8**: `apps/web` + `@lcc/i18n` (новые ключи). Без обязательных изменений `@lcc/contracts` / server / `@lcc/ui` API. Typecheck + depcruise зелёные.

## Decision

**Chosen option**: Client only Milestone C. Language preference persists; UI stays Russian until Stage 2 en dictionary. No GameRow / contracts changes. No S12 period filter.

**Assumed**: AC-6 option A (persist language, no locale switch) until English dictionary ships.

**Implementation skills**: `develop` UI guide · `@lcc/ui`

## Feature design

### Scope boundaries

| In                                | Out                                        |
| --------------------------------- | ------------------------------------------ |
| S12 SkeletonRow ×6 + EmptyState   | Period / venue FilterSheet                 |
| MemberRatingBlock home-card lists | Per game Δ / opponent avatar / GameRow API |
| S15 PhotoUpload in edit           | Runtime `en` locale + en dictionary        |
| S15 language Mode + PATCH         | Own tournament history on S15              |
| S15 MetricTiles home-card wrap    | Rating sparkline; standings rating (53)    |

### Value sourcing

| Action           | Value                       | Source                                         |
| ---------------- | --------------------------- | ---------------------------------------------- |
| Leaderboard      | existing rows               | `GET /v1/ratings`                              |
| Player history   | existing                    | `GET /v1/catalog/members/:id`                  |
| Language persist | `ru` \| `en`                | `MyProfile.language` + `PATCH /v1/me/settings` |
| Language labels  | «Русский» / «English»       | new i18n keys under `profile.*`                |
| Avatar           | preview URL + upload/delete | existing me avatar endpoints + `PhotoUpload`   |
| Skeleton / Empty | components                  | `@lcc/ui` `SkeletonRow`, `EmptyState`          |

### UX surface

| Surface           | Change                                                              |
| ----------------- | ------------------------------------------------------------------- |
| S12 loading       | `SkeletonRow` ×6 when first load                                    |
| S12 empty         | `EmptyState`                                                        |
| MemberRatingBlock | tournaments + games as `section.home-card`; hide stats if both zero |
| S15 edit          | `PhotoUpload` + hidden file input                                   |
| S15 language      | Mode screen with two rows; menu row shows current                   |
| S15 home          | MetricTiles in home-card                                            |

### Key invariants

- Catalog mask and privacy (Q03) unchanged.
- LCC Rating never labeled as FIDE/ФШР.
- Theme toggle remains feature 44 / 0042 (out of this slice).
- No new server modules; no `@lcc/ui` GameRow signature change.

### Critical test scenarios

| Scenario                     | Expected                                                    | AC         |
| ---------------------------- | ----------------------------------------------------------- | ---------- |
| S12 loading, empty items     | 6 SkeletonRow                                               | AC-1       |
| S12 empty after load         | EmptyState                                                  | AC-1       |
| MemberRatingBlock zero stats | stats card hidden                                           | AC-3       |
| MemberRatingBlock with games | games section home-card; GameRow unchanged map              | AC-3, AC-4 |
| S15 language select en       | PATCH `{ language: "en" }`; state updates; UI still ru copy | AC-6       |
| S15 language PATCH fail      | toast saveError                                             | AC-6       |
| S15 PhotoUpload pick         | triggers existing upload path                               | AC-5       |
| typecheck / depcruise        | green                                                       | AC-8       |

## Build plan

1. [x] S12 skeletons + EmptyState (keep count label) → **AC-1, AC-2**
2. [x] MemberRatingBlock home-card lists + empty stats rule → **AC-3, AC-4**
3. [x] S15 PhotoUpload + language Mode + MetricTiles wrap → **AC-5, AC-6, AC-7**
4. [x] i18n keys + typecheck/depcruise → **AC-8**

## Consequences

**Positive**: S12/S13/S15 match Home/Events chrome without API risk; language preference stored for later locale work.

**Negative / tradeoffs**: Choosing English does not switch UI yet. Game cards stay without per game Δ.

## Follow-up

- [ ] Runtime locale + `en` dictionary (Stage 2 language)
- [ ] S12 period / venue FilterSheet
- [ ] Per game Δ + opponent avatar on `MemberGameHistoryItem`
- [ ] Own history on S15
- [ ] Features 52 / 53

## Rationale

See [rationale.md](./rationale.md).
