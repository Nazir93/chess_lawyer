# Rationale: 0018 event reminders

## Context

Features 12–15 emit event outbox topics but `EventOutboxConsumer` only acks them. Q19 and ТЗ §8 require real delivery for registration, waitlist offers, cancel/update, and timed reminders. Notifications already drain application and lead outbox with bot + in_app + idempotency_keys.

## Options considered

### Option 1: Fan-out in events module

Events would call Telegram. Violates «notifications sole sender».

### Option 2: notifications drains event outbox + reminder poller (chosen)

Reuse application consumer pattern; events stay write/outbox only; reminder scheduling owned by notifications calling a thin events query API.

### Option 3: BullMQ delayed jobs per registration

Heavier than current outbox poller style; stack already uses outbox + interval workers for seat offers.

## Rationale

Option 2 matches AGENTS.md module rules, Q19 defaults, and the 0011 delivery shape so feature 30/32 extend one dispatcher.

## References

- docs/product/tz.md §8
- docs/product/open-questions.md Q19
- docs/specs/0011-bot-application-notifications/index.md
