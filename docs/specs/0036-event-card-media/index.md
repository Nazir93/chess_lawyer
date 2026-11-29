# 0036. Обложки и аватарки в карточках мероприятий

**Date**: 2026-11-30
**Status**: Accepted

## Summary

Карточки мероприятий уже на `EventCard`, но обложка и ряд аватарок пустые: `venueCoverFileId` есть в запросах списка, но не отдаётся клиенту, а `participantsPreview` заглушен. Этот срез прокидывает cover и маскированный preview записавшихся (Q03/Q27) в Home, S08 и S09. Staging и VPS не нужны; достаточно local API.

## Requirements

**User stories**:

- Как член, я вижу обложку площадки на ближайшем событии и в календаре, если она загружена.
- Как член, я вижу до пяти аватарок/имён записавшихся по правилам каталога, без раскрытия скрытых профилей.

**Acceptance criteria**:

- **AC-1**: `EventListItem` и `HomeNextEvent` содержат `coverFileId: string | null` (UUID файла или null). Web строит URL `/v1/files/{id}/content` как сейчас на detail.
- **AC-2**: `participantsPreview` на `EventDetail` (и опционально краткий preview на list/home: до 5 элементов) имеет схему `{ displayName: string, avatarUrl: string | null }[]` вместо `z.never()`. Маска: `showInCatalog` → реальное имя + avatar URL; иначе displayName = i18n/server label «Участник клуба», `avatarUrl=null` (Q27). Только статусы записи registered/attended (и offered? **нет**, только confirmed registered/attended). Cap 5, порядок по времени записи.
- **AC-3**: Server `toListItem` / `getNextEventSummary` / `toDetail` заполняют cover из уже joined `venueCoverFileId`; preview через batch profile seeds (как rating/catalog), без открытия organizer `listParticipants` членам.
- **AC-4**: Web Home + S08 `EventCard` передают `coverUrl` и `avatars`; S09 использует `participantsPreview` вместо текста «появится позже» когда массив не пуст.
- **AC-5**: OpenAPI regenerated / contracts green; typecheck; depcruise; unit or service test: hidden catalog member never leaks displayName/avatar in preview.

## Decision

**Chosen option**: Map existing joined cover id into DTOs; add masked participantsPreview builder reusing catalog visibility; wire EventCard props on web.

**Implementation skills**: `nestjs-feature` · `tdd`

## Feature design

### Data model sketch

No new tables. Read `registrations` + `profiles` visibility for preview.

### API surface

| Endpoint             | Change                                                            |
| -------------------- | ----------------------------------------------------------------- |
| `GET /v1/events`     | EventListItem + coverFileId, optional participantsPreview (cap 5) |
| `GET /v1/events/:id` | participantsPreview real shape; cover already on venue            |
| `GET /v1/home`       | HomeNextEvent + coverFileId + optional participantsPreview        |

### Auth model

Unchanged member policies. Preview only for callers who already may see the event.

### Value sourcing

| Value               | Source                                                                   |
| ------------------- | ------------------------------------------------------------------------ |
| coverFileId         | joined venue cover from list/next/detail queries                         |
| preview displayName | profiles via catalog mask                                                |
| preview avatarUrl   | `/v1/files/{avatarFileId}/content` when catalog visible                  |
| hidden label        | settings/i18n constant «Участник клуба» (server string matching catalog) |

### Critical test scenarios

| Scenario                     | Expected                     | AC         |
| ---------------------------- | ---------------------------- | ---------- |
| Event with venue cover       | coverFileId non-null on list | AC-1       |
| 3 registered catalog-visible | preview length 3 with names  | AC-2       |
| 1 hidden member              | label + null avatar          | AC-2, AC-5 |
| Home EventCard               | img cover when id set        | AC-4       |

## Build plan

1. [x] Contracts Zod + OpenAPI → **AC-1**, **AC-2**
2. [x] Server map cover + preview builder + test mask → **AC-3**, **AC-5**
3. [x] Web Home/S08/S09 EventCard wiring → **AC-4**
4. [x] typecheck/depcruise → **AC-5**

## Consequences

**Positive**: Cards match refs visually when data exists; privacy preserved.

**Negative / tradeoffs**: List query may need N+1 avoided via batch; cap 5 hides long waitlists intentionally.

## Follow-up

- [ ] Feature 36 trainers when content exists
- [ ] Pilot staging when VPS/domain arrive

## Rationale

See [rationale.md](./rationale.md).
