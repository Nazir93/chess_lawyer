# 0011 Rationale: Бот и уведомления о заявке

## Context

Фичи 9–10 пишут outbox `application.*`, но доставка в Telegram не реализована; модуль `notifications` и worker пустые. ТЗ §8 и Done when фичи 11 требуют webhook с секретом, дедуп `update_id`, `/start` по статусу, Menu Button и уведомления кандидату без ПДн. Таблица `telegram_updates` и `notifications` уже в схеме 0002.

## Options considered

### Option 1: Webhook on API + notifications owns send and commands (chosen)

Claim via auth public API; webhook and Bot API client in notifications; worker drains outbox.

**Pros**: matches «notifications единственный шлёт в Telegram»; one place for copy; aligns with telegram-bots skill (2xx after durable claim).

**Cons**: needs 0001 edge `notifications→auth`.

### Option 2: Long polling in worker only

**Pros**: simpler local.

**Cons**: Done when and staging/prod expect webhook; getUpdates blocked while webhook set; weaker for dual instance.

### Option 3: grammY / telegraf framework

**Pros**: handlers sugar.

**Cons**: another dep; Nest already owns HTTP; thin fetch client enough for MVP commands.

## Rationale

Option 1. Reuse existing outbox from applications. PrincipalLoader already encodes visitor/candidate/member for `/start`. Idempotency via `idempotency_keys` + update_id PK. Skip Web Push and S16 UI to keep Tracer Bullet thin.

## References

- ТЗ 1.1 §8, §14 bot, UC01
- telegram-bots skill (webhook secret, update_id dedup)
- Specs 0002, 0009 outbox topics, 0010 membership
- Schema: `telegram_updates`, `notifications`, `outbox_messages`
