# 0037. Разослать анонс мероприятия с A06

**Date**: 2026-11-30
**Status**: Accepted

## Summary

Follow-up спеки 0029: на A06 админ вручную шлёт клубный анонс опубликованного мероприятия шаблоном `event.announce` (рефы 03/37). Отмена уже шлёт `event.cancelled` зарегистрированным; этот срез добавляет кнопку «Разослать анонс» и включает `wired:true` для `event.announce`. Local Docker достаточен; VPS не нужен.

## Requirements

**User stories**:

- Как админ, после публикации я могу разослать анонс всем активным членам в бот / in-app / push без ручного broadcast.
- Как член, я получаю текст по шаблону `event.announce` (редактируемый в A10) со ссылкой на карточку события.

**Acceptance criteria**:

- **AC-1**: `POST /v1/admin/events/:id/announce` требует admin session + `eventsManage`, заголовок `Idempotency-Key`, статусы только `published` | `registration_closed`. Иначе 403/409/422 по коду.
- **AC-2**: В той же транзакции (или атомарно с аудитом) пишется outbox topic `event.announce` и audit `EVENT_ANNOUNCE`. Повтор с тем же Idempotency-Key не создаёт второй outbox.
- **AC-3**: Consumer шлёт всем **active** членам чанками (как broadcast), рендер через `MessageTemplatesService.render("event.announce", …)`; `event.announce` в registry `wired:true`. Push eligible как `event.*` / добавить в ALWAYS_PUSH_EXACT.
- **AC-4**: Placeholders: title, venue, address, startAt, format, timeControl, registerUrl (`APP_ORIGIN` + deep path к событию). Assumed: аудитория = все active members (не только записавшиеся).
- **AC-5**: Admin A06 кнопка «Разослать анонс» на published/registration_closed; i18n RU; typecheck/depcruise/tests green.

## Decision

**Chosen option**: New admin announce endpoint on `events` + outbox consumed in `notifications` event consumer with chunked `listActiveUserIds`; reuse template registry.

**Assumed**: Recipients = all active members (club promo). Cancel path unchanged (already auto-notifies registrants). Club chat (Q14 stage 2) out of slice.

**Implementation skills**: `nestjs-feature` · `tdd`

## Feature design

### API surface

| Endpoint                             | Change                                                 |
| ------------------------------------ | ------------------------------------------------------ |
| `POST /v1/admin/events/:id/announce` | New; empty body; Idempotency-Key; returns event detail |

### Auth model

Same as publish/cancel: `AdminClientPolicy` + `MatrixPolicy.eventsManage`.

### Value sourcing

| Value       | Source                                                           |
| ----------- | ---------------------------------------------------------------- |
| Recipients  | `MembershipService.listActiveUserIds` chunked                    |
| Body text   | `message_templates` key `event.announce`                         |
| registerUrl | `APP_ORIGIN` + `/` with event deep link convention used by inbox |
| Audit       | `EVENT_ANNOUNCE`                                                 |

### Critical test scenarios

| Scenario                    | Expected                      | AC         |
| --------------------------- | ----------------------------- | ---------- |
| Announce published          | outbox + audit                | AC-1, AC-2 |
| Announce draft              | 409                           | AC-1       |
| Replay same Idempotency-Key | no second outbox              | AC-2       |
| Template wired              | `wired:true` in registry list | AC-3       |

## Build plan

1. [x] Contracts + audit action + template wired → **AC-1**, **AC-3**
2. [x] Server announce + consumer chunk + tests → **AC-2**, **AC-3**, **AC-4**
3. [x] Admin A06 button + i18n → **AC-5**
4. [x] typecheck/depcruise → **AC-5**

## Consequences

**Positive**: Ops can blast upcoming nights without generic broadcast UI; copy editable in A10.

**Negative / tradeoffs**: Club-wide blast can be noisy; rate limit / cooldown left as follow-up (0029 already noted).

## Follow-up

- [ ] Optional cooldown per admin (0029)
- [ ] Club chat post when Q14 stage 2
- [ ] Feature 36 trainers when content exists

## Rationale

See [rationale.md](./rationale.md).
