# 0015. Регистрация на мероприятие

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Член записывается и отменяет запись до дедлайна (BR08 / `cutoffAt`). Операция атомарна и идемпотентна по ключу. Вместимость не превышается при гонках. Приостановленный член не записывается. Бот получает outbox подтверждения. Лист ожидания — фича 14.

## Requirements

**User stories**:

- Как активный член, я записываюсь на опубликованное мероприятие до дедлайна одной кнопкой.
- Как член, я отменяю запись до дедлайна; повторный клик с тем же ключом идемпотентности безопасен.
- Как система, я не допускаю двойную запись и переполнение вместимости.

**Acceptance criteria**:

- **AC-1**: `POST /v1/events/:id/register` requires `events.register` (active member only; suspended denied). Event must be `published` (Assumed also `registration_closed` → 409). Before `cutoffAt`. Header `Idempotency-Key` required (1–128 chars); same key + same actor returns same registration payload.
- **AC-2**: Transaction: lock event row `FOR UPDATE`; if `capacity` null or `registered_count < capacity` → insert `registrations` status `registered` and increment `registered_count`; unique `(event_id, member_id)` → idempotent success if already `registered`. Concurrent overflow → 409 `event_full`.
- **AC-3**: `POST /v1/events/:id/unregister` (or DELETE) before cutoff: status → `cancelled`, decrement count if was registered; after cutoff → 409. Idempotent if already cancelled.
- **AC-4**: Outbox `registration.created` / `registration.cancelled` (no PII beyond membershipId/eventId) for notifications (feature 11 consumer pattern). Audit `REGISTRATION_CREATE|CANCEL`.
- **AC-5**: Detail DTO: `myRegistration` `{ status }` or null; `registeredCount` live; `participantsPreview` Assumed empty until Q27 avatars (feature 17) — show count only.
- **AC-6**: Web S10: enable register/cancel CTA; i18n; contracts; domain tests TDD for capacity race scenario (unit with mocked store ordering) + unique conflict; depcruise unchanged (events may call membership public API for member id).

## Decision

**Chosen option**: Keep registrations inside `events` module (table already owned there). Membership lookup via `MembershipService` public read by userId (events → membership for this feature; update 0001 map). Waitlist path deferred to 14 (full → 409, not waitlist).

**Implementation skills**: `tdd` · `nestjs-feature` · `nestjs-data` · `nestjs-testing`

## Feature design

### API

| Endpoint                         | Auth                              |
| -------------------------------- | --------------------------------- |
| `POST /v1/events/:id/register`   | events.register + Idempotency-Key |
| `POST /v1/events/:id/unregister` | events.register                   |

### Value sourcing

| Value            | Source                                          |
| ---------------- | ----------------------------------------------- |
| membershipId     | membership.findByUserId (active)                |
| cutoff           | events.cutoff_at                                |
| capacity / count | events row under FOR UPDATE                     |
| idempotency      | infra.idempotency_keys (scope `event_register`) |

### Critical tests

| Scenario                                 | AC         |
| ---------------------------------------- | ---------- |
| Double register same key → same body     | AC-1       |
| Parallel capacity race → one 201 one 409 | AC-2       |
| Suspended → 403                          | AC-1       |
| After cutoff → 409                       | AC-1, AC-3 |

## Build plan

1. [ ] Domain register/cancel rules + contracts + policies probe → **AC-1**, **AC-6**
2. [ ] Store FOR UPDATE + idempotency + outbox → **AC-2**, **AC-3**, **AC-4**
3. [ ] Detail myRegistration + Web CTA → **AC-5**, **AC-6**

## Consequences

**Positive**: UC02 core; 14 plugs waitlist into full path.

**Negative / tradeoffs**: Full event returns 409 not waitlist until 14; participantsPreview empty.

## Follow-up

- [ ] Feature 14 waitlist
- [ ] Bot copy for registration topics
- [ ] Q27 avatar preview

## Rationale

See [rationale.md](./rationale.md).
