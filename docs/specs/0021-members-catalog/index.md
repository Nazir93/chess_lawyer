# 0021. Каталог членов клуба (S14)

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Действительные члены открывают каталог из профиля: поиск по имени, фильтр специализации. Сервер отдаёт только профили с `showInCatalog` и только поля, разрешённые владельцем (Q03). Скрытые по прямой ссылке не открываются. Кандидат, посетитель и приостановленный получают отказ. LCC Rating и турнирная история — заглушки до фичи 23.

## Requirements

**User stories**:

- Как член, я ищу других членов по имени и специализации.
- Как член, я открываю карточку другого члена и вижу только то, что он разрешил.
- Как владелец скрытого профиля, я не появляюсь в каталоге и по прямой ссылке.

**Acceptance criteria**:

- **AC-1**: `GET /v1/catalog/members?q=&specialization=&limit=&cursor=` только `profiles.readCatalog` (active member / admin). Ответ: items с `userId`, `displayName`, `avatarUrl` (или null), опционально profession/specialization если флаги разрешают зрителю; cursor pagination.
- **AC-2**: В выдаче только `membership.status=active` и `visibilityFlags.showInCatalog !== false`. Поиск `q` — ilike по `displayName` (Assumed). Фильтр specialization — ilike по `specialization` среди видимых.
- **AC-3**: `GET /v1/catalog/members/:userId` (`profiles.readPublic`): всегда displayName + avatar + rating stub; about/profession/specialization/telegram/externalRating только по флагам; админ видит profession/specialization даже при `profession=false`. Hidden (`showInCatalog=false`) → 404 для не-админа (не 403, чтобы не светить существование).
- **AC-4**: Visitor / candidate / suspended → 403 на оба эндпоинта (матрица уже так).
- **AC-5**: Telegram username берётся из `users.telegram_username` (Assumed колонка или null) только если `visibilityFlags.telegram=true`.
- **AC-6**: Web S14: список + поиск + фильтр + карточка; вход из S15; i18n; domain тест маскировки полей; typecheck/depcruise green. История турниров / LCC Rating — stub null/empty до 23.

## Decision

**Chosen option**: Expand `profiles` with CatalogService (read memberships join for active filter; no MembershipModule import to avoid cycle). Field mask pure function in `domain/catalog-visibility.ts`.

**Implementation skills**: `nestjs-feature` · `tdd`

## Feature design

### Field mask (viewer perspective)

| Field                      | Members see when                                                                                           | Admin  |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- | ------ |
| displayName, avatar        | always (if in catalog)                                                                                     | always |
| about                      | `about=true`                                                                                               | same   |
| profession, specialization | `profession=true`                                                                                          | always |
| telegram                   | `telegram=true`                                                                                            | same   |
| externalRating(+url)       | Assumed: always if set when in catalog (Q03 lists it as optional owner field, default visible once filled) | same   |
| rating, tournamentHistory  | stub                                                                                                       | stub   |

### API

| Endpoint                          | Policy               |
| --------------------------------- | -------------------- |
| GET `/v1/catalog/members`         | profiles.readCatalog |
| GET `/v1/catalog/members/:userId` | profiles.readPublic  |

### Critical tests

| Scenario                                            | AC         |
| --------------------------------------------------- | ---------- |
| Mask hides about/profession/telegram                | AC-3       |
| showInCatalog false → absent from list + 404 detail | AC-2, AC-3 |

## Build plan

1. [x] Domain mask + CatalogService + contracts → **AC-1**–**AC-5**
2. [x] HTTP controllers → **AC-1**–**AC-4**
3. [x] Web S14 + i18n + tests → **AC-6**

## Consequences

**Positive**: Q03 flags from feature 17 enforced server side.

**Negative / tradeoffs**: Rating/history stubs; telegram username Assumed from users table (nullable).

## Follow-up

- [ ] Feature 23 fills rating + tournament history on catalog card
- [ ] Q27 participant list anonymization for hidden members (events)

## Rationale

See [rationale.md](./rationale.md).
