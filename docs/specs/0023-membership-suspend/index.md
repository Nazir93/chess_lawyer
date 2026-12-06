# 0023. Приостановка и прекращение членства (UC05, A04)

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Админ приостанавливает, прекращает или восстанавливает членство. Статус меняется сразу; все сессии пользователя отзываются; QR и закрытые API отказывают (principal → restricted_visitor). Аудит с основанием. Outbox уведомляет члена; при наличии `TELEGRAM_CLUB_CHAT_ID` бот пытается удалить из закрытого чата (Q14). Предстоящие записи на мероприятия отменяются.

## Requirements

**User stories**:

- Как админ, я приостанавливаю или прекращаю членство с обязательным основанием.
- Как админ, я восстанавливаю приостановленного члена.
- Как приостановленный, я сразу теряю доступ ко всем закрытым ресурсам.

**Acceptance criteria**:

- **AC-1**: `POST /v1/admin/members/:id/suspend|terminate|restore` с `{ reason }` (min 3). Policy `membership.suspend` + admin client. Transitions: active→suspended; suspended→active; active|suspended→terminated. Invalid → 409.
- **AC-2**: В той же операции: update status (+ `endDate` on terminate), audit (`MEMBERSHIP_SUSPEND` / `TERMINATE` / `RESTORE`), outbox `membership.suspended|terminated|restored`, `SessionService.revokeAll(userId)`.
- **AC-3**: Следующий запрос с отозванной сессией → 401; с новой сессией suspended/terminated → нет member policies (home/card/register). QR verify → `suspended`.
- **AC-4**: Outbox consumer: bot+in_app notify (system, нельзя отключить); optional kick from `TELEGRAM_CLUB_CHAT_ID`; cancel upcoming registrations (`registered`/`waitlisted`/`offered`) via events API.
- **AC-5**: Admin A04 detail: кнопки suspend/terminate/restore + поле reason. i18n; domain transition tests; typecheck/depcruise green.

## Decision

**Chosen option**: Status mutations in `membership`; session revoke via global `SessionService`; side effects via outbox → notifications consumer (notify, chat kick, events cancel).

**Assumed**: Upcoming open registrations cancelled on suspend/terminate (not on restore). Terminate sets `endDate` to today.

**Implementation skills**: `nestjs-feature` · `tdd`

## Build plan

1. [x] Domain transitions + MembershipService mutate + admin HTTP → **AC-1**, **AC-2**
2. [x] Outbox consumer + events cancelUpcoming + env chat → **AC-3**, **AC-4**
3. [x] Admin UI + tests → **AC-5**

## Consequences

**Positive**: UC05 closed; BR05 session revoke.

**Negative / tradeoffs**: Chat kick best-effort if bot not admin.

## Follow-up

- [ ] Feature 30: clear push subscription on suspend
- [ ] Feature 26: export includes status change dates

## Rationale

See [rationale.md](./rationale.md).
