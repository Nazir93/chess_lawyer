# 0018. Напоминания и доставка уведомлений о мероприятиях

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Worker через модуль `notifications` реально доставляет event outbox (запись, отмена записи, лист ожидания, отмена/изменение мероприятия) в Telegram бот и канал `in_app`. Отдельный планировщик шлёт напоминания за 24 ч и за 2 ч (Q19) один раз на пару (событие, член, окно). Опциональные напоминания читают `profiles.notification_prefs`; системные (offer, cancel/update) не отключаются. Web Push остаётся заглушкой до фичи 30.

## Requirements

**User stories**:

- Как участник, я получаю в боте и в приложении подтверждение записи, предложение места, отмену/сдвиг мероприятия и напоминания перед стартом.
- Как член, я могу отключить только необязательные напоминания, не теряя системные сообщения.
- Как система, я не шлю одно и то же уведомление дважды при повторах очереди.

**Acceptance criteria**:

- **AC-1**: `EventOutboxConsumer` обрабатывает `registration.created` | `registration.cancelled` | `registration.waitlisted` | `seat_offer.created` | `event.cancelled` | `event.updated`: для каждого адресата создаёт `notifications` (`bot` + `in_app`), шлёт `sendMessage`, ставит `outbox.publishedAt`. Идемпотентность через `idempotency_keys` (`notify.event`, key из payload). → ТЗ §8.
- **AC-2**: Адресаты: активная регистрация `registered`/`offered`/`waitlisted`/`attended` по событию (для cancel/update/reminder); для registration.* и seat_offer — владелец `membershipId` из payload. Без ПДн в тексте бота (название события, время, «откройте приложение»).
- **AC-3**: На `events.update` при смене `startAt` или `venueId` пишется outbox `event.updated` (idempotencyKey `event.updated:{eventId}:{version}` Assumed = `updatedAt` ISO). Cancel уже пишет `event.cancelled`.
- **AC-4**: `EventReminderService` (worker/local poller): для опубликованных событий с `startAt` в окнах **24h±skew** и **2h±skew** (Assumed skew 5 min; offsets из settings `BR17` `{ hoursBefore: [24, 2] }` seeded) создаёт outbox `event.reminder` на каждого `registered`/`offered` участника с key `event.reminder:{eventId}:{membershipId}:{hours}`. Ровно одна доставка на ключ.
- **AC-5**: Prefs: `notification_prefs.eventReminders` (default `true`). Если `false`, reminder → только `in_app` (или skip bot Assumed: skip bot channel, still write `in_app`). System templates (`seat_offer.*`, `event.cancelled`, `event.updated`, `registration.*`) игнорируют prefs. `PATCH /v1/me/notification-prefs` `{ eventReminders?: boolean }` для активного члена (тонкий API до полного S15).
- **AC-6**: Push channel: не шлём (нет подписок / feature 30); при matrix «да» для reminder/update пишем Assumed `channel=push` row со status `skipped` **или** пропускаем push row entirely (prefer skip row until 30).
- **AC-7**: Domain/unit tests: reminder window selection, prefs gate, idempotent notify key; typecheck/depcruise green; bot copy in i18n. S16 UI deferred to feature 32 (rows exist).

## Decision

**Chosen option**: Keep fan-out in `notifications` (sole Telegram sender). Events only emits outbox. Shared `NotifyDispatch` helper inside notifications (extract from application consumer pattern). Reminder poller in notifications (reads events/registrations via Drizzle Assumed read exception like access principal, **or** thin `EventsService.listReminderCandidates` public API — prefer public API to avoid table ownership breach).

**Implementation skills**: `tdd` · `nestjs-feature` · `telegram-bots` · `nestjs-data`

## Feature design

### Templates

| Template                                   | Trigger         | Opt-out                |
| ------------------------------------------ | --------------- | ---------------------- |
| `registration.created`                     | outbox          | no                     |
| `registration.cancelled`                   | outbox          | no                     |
| `registration.waitlisted`                  | outbox          | no                     |
| `seat_offer.created`                       | outbox          | no (system)            |
| `event.cancelled`                          | outbox          | no                     |
| `event.updated`                            | outbox          | no                     |
| `event.reminder.24h` / `event.reminder.2h` | reminder outbox | yes (`eventReminders`) |

### Module seams

```
events.update / cancel / register…
  → outbox_messages
notifications.EventOutboxConsumer
  → resolve recipients → NotifyDispatch (bot+in_app)
notifications.EventReminderService
  → events.listReminderDue(now) → outbox event.reminder
profiles notification prefs patch
  → profiles.notification_prefs
```

**Assumed (events public API)**: `EventsService.listReminderDue({ now, hoursBefore, skewMinutes })` returns `{ eventId, title, startAt, membershipId, userId }[]` without notifications importing events tables. Notifications may import EventsModule.

**Assumed (BR17)**: seed `{ hoursBefore: [24, 2], skewMinutes: 5 }`.

### Value sourcing

| Value            | Source                                                       |
| ---------------- | ------------------------------------------------------------ |
| reminder offsets | settings BR17                                                |
| prefs            | profiles.notification_prefs.eventReminders                   |
| recipients       | events public API / registration payload membership → userId |
| copy             | packages/i18n bot.* keys                                     |

### Critical tests

| Scenario                                       | AC   |
| ---------------------------------------------- | ---- |
| Duplicate outbox idem key → one bot send       | AC-1 |
| Prefs false → no bot for reminder, in_app kept | AC-5 |
| Window 24h picks registered once               | AC-4 |

## Build plan

1. [x] BR17 + prefs API + NotifyDispatch extract + event copy → **AC-5**, **AC-7**
2. [x] EventOutboxConsumer real fan-out + event.updated outbox → **AC-1**–**AC-3**
3. [x] Reminder poller + events.listReminderDue → **AC-4**
4. [x] Tests + i18n → **AC-7**

## Consequences

**Positive**: §8 event rows live; feature 32 can list in_app; feature 30 plugs push into same dispatch.

**Negative / tradeoffs**: No S16 UI yet; no Web Push; reminder skew Assumed.

## Follow-up

- [ ] Feature 32 S16 inbox UI
- [ ] Feature 30 Web Push in NotifyDispatch
- [ ] Full S15 notification toggles UI

## Rationale

See [rationale.md](./rationale.md).
