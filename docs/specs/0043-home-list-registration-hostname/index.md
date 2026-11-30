# 0043. Home/list: myRegistration и hostName

**Date**: 2026-11-30
**Status**: In Progress

## Summary

На главной и в списке мероприятий кнопка карточки должна говорить правду: «Записаться» только если событие опубликовано и член ещё не в записи, иначе «Открыть». На карточке nextEvent и в списке показывается имя первого организатора. Данные приходят с сервера в узком виде, без чужих регистраций.

## Requirements

**User stories**:

- Как член, на главной я вижу «Записаться» только если я ещё не записан на ближайшее событие.
- Как член, в upcoming списке та же логика CTA без захода в карточку.
- Как член, на карточке вижу организатора (host), когда он назначен.

**Acceptance criteria**:

- **AC-1**: В `@lcc/contracts` раньше `MyRegistration` объявить канонический `RegistrationStatusSchema`. `EventListItem` и `HomeNextEvent` получают `hostName: string | null` и `myRegistration: { status: RegistrationStatus } | null`. `HomeNextEvent` также получает `cutoffAt` и `status` (для той же CTA-формулы, что у list). Detail по-прежнему отдаёт полный `MyRegistration`.
- **AC-2**: `GET /v1/home` заполняет поля nextEvent для текущего пользователя: active membership → своя регистрация; иначе `myRegistration: null`. Чужие регистрации не попадают в ответ.
- **AC-3**: `GET /v1/events` (member) принимает `@CurrentUser`, `listMember({ …, userId })` обогащает каждый item. Admin list использует тот же `EventListItem`: `hostName` заполнен, `myRegistration` всегда `null`.
- **AC-4**: Общий helper `showEventRegisterCta` (web, test-first): `true` только если `status === "published"` **и** `now < cutoffAt` **и** регистрация не блокирует (`null` / `cancelled` / `offer_expired`). Блокирующие статусы: `registered | waitlisted | offered | attended | no_show`. Home и Events list используют helper для CTA; иначе `events.openDetail`. `hostName` на карточке, если не null.
- **AC-5**: `hostName` = displayName организатора с earliest `grantedAt`, tie-break `roleId`/`userId`; пустой displayName пропускается; если никого нет → `null`.
- **AC-6**: OpenAPI из Zod; unit тесты (home/list mapping, CTA helper: cutoff, cancelled re-open, blocking statuses, host order); typecheck + depcruise. Без registration id на list/home.

## Decision

**Chosen option**: Расширить list/home DTO узким `myRegistration.status` + `hostName`; CTA матрица «Записаться» только для published без своей записи.

**Implementation skills**: `nestjs-feature`, `nestjs-data`, `develop` UI guide

## Feature design

### Scope boundaries

| In                                               | Out                                   |
| ------------------------------------------------ | ------------------------------------- |
| Contracts + OpenAPI                              | Multi upcoming на Home                |
| `getNextEventSummary(userId?)` + list enrichment | Полный MyRegistration на list         |
| Home + Events list EventCard CTA/host            | Отдельные подписи под каждый статус   |
| Organizer displayName #1                         | Смена правил назначения организаторов |

### Data model sketch

No new tables. Read paths:

| Field            | Source                                                                                             |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| `hostName`       | Organizers for event, sort `grantedAt` ASC then id ASC; first non-empty `displayName`; else `null` |
| `myRegistration` | Store registration for `(eventId, membershipId)` → `{ status }` or `null`                          |

Shared Zod (order matters): extract `RegistrationStatusSchema` before Home/list; `EventListRegistrationSchema = z.object({ status: RegistrationStatusSchema }).nullable()`.

Add to `EventListItemSchema`: `hostName`, `myRegistration`.
Add to `HomeNextEventSchema`: `status`, `cutoffAt`, `hostName`, `myRegistration`.
`EventDetailSchema.extend` keeps full `myRegistration` override.

### API surface

| Endpoint          | Method | Change                                         | Auth   |
| ----------------- | ------ | ---------------------------------------------- | ------ |
| `/v1/home`        | GET    | nextEvent fields; pass `user.id`               | member |
| `/v1/events`      | GET    | `@CurrentUser` → `listMember({ userId })`      | member |
| Admin events list | GET    | same DTO: hostName set, `myRegistration: null` | admin  |

### Server enrichment (named seams)

- `hostNameForEvents(eventIds): Map<id, string \| null>` — batch organizers, AC-5 pick.
- `registrationStatusForEvents(eventIds, membershipId): Map<id, { status } \| null>` — batch by membership.
- `toListItem(row, preview, { hostName, myRegistration })`.
- `getNextEventSummary(userId?: string)` / `listMember({ tab, typeFilter, userId })`.

### Value sourcing

| Action             | Value             | Source                                    |
| ------------------ | ----------------- | ----------------------------------------- |
| Home nextEvent     | row               | `findNextPublished`                       |
| status / cutoffAt  | fields            | event row                                 |
| hostName           | string\|null      | `hostNameForEvents` (AC-5)                |
| myRegistration     | `{status}\|null`  | membership of `userId` + registration map |
| CTA                | boolean           | `showEventRegisterCta` (AC-4)             |
| EventCard hostName | string\|undefined | `hostName \|\| undefined`                 |

### Key invariants

- Only the authenticated member's registration status is attached (admin always null).
- `hostName` is a public role label on the event (same Assumed as S09).
- CTA mirrors open registration: published, before cutoff, non-blocking registration status.

### Security model

- Registration lookup scoped by `membership.findActiveByUserId(userId)`.
- No registration UUID on list/home slim DTO.

### Critical test scenarios

- nextEvent with no organizers → `hostName: null` → **AC-1**, **AC-2**
- Two organizers → earlier `grantedAt` wins; empty name skipped → **AC-5**
- Member `registered` → CTA false → **AC-4**
- Member `cancelled` on published before cutoff → CTA true → **AC-4**
- Published after cutoff → CTA false → **AC-4**
- `registration_closed` → CTA false → **AC-4**
- Admin list item → `myRegistration: null`, hostName may be set → **AC-3**
- Member list enrichment uses only that membership → **AC-6**

### Failure and edge cases

- Organizers empty → hostName null.
- Registration miss → null (eligible if event open).
- Past tab: enrich fields; CTA false via status/cutoff or past UI.

## Build plan

Tracer Bullet: contracts → server enrich → web CTA helper → tests/OpenAPI.

1. [x] Zod: extract `RegistrationStatusSchema`; extend list + home; OpenAPI → **AC-1**, **AC-6**
2. [x] Server batch host/registration + `listMember(userId)` + `getNextEventSummary(userId)` + admin null registration → **AC-2**, **AC-3**, **AC-5**
3. [x] Web `showEventRegisterCta` + Home/Events EventCard → **AC-4**
4. [x] Unit tests (mapping + CTA + host order) + typecheck/depcruise → **AC-6**

## Consequences

**Positive**: Closes 0041 Assumed about wrong Home CTA; cards show organizer without opening detail.

**Negative / tradeoffs**: List/home queries do N organizer + registration lookups (batch where possible); slim status may need a follow up if product wants waitlist position on the card.

**Neutral**: Detail CTA unchanged (RegistrationActions).

## Follow-up

- [ ] Multi upcoming on Home (0041)
- [ ] Optional waitlist position on card CTA copy
- [ ] Confirm organizers visibility vs catalog hide (same Assumed as 0038)

## Rationale

See [rationale.md](./rationale.md).
