# 0081. Desk extras (waitlist promote, metro, notes)

**Date**: 2026-12-17
**Status**: In Progress (verify PASS 2026-12-17; test/review owed)
**Scope feature**: 82

## Summary

Пилотной админке не хватает трёх операционных мелочей из QA: вручную посадить человека с листа ожидания при свободном месте, указать метро у площадки, оставить короткую служебную заметку в досье члена. Взносы не входят (ТЗ A06). Решение держит FIFO для обычного потока (0016), а promote делает только администратор с аудитом и проверкой вместимости.

## Requirements

**User stories**:

- As an admin at check in, I want to promote a waitlisted member into a free seat so that staff can seat people without waiting for the offer timer.
- As an admin, I want an optional metro field on a venue so that members find the place faster.
- As an admin, I want a private note on a member dossier so that club ops remember context without a CRM.

**Acceptance criteria**:

- **AC-1**: `POST /v1/admin/events/:eventId/registrations/:registrationId/promote` (admin/organizer with event manage rights as today for check in desk): registration must be `waitlisted` or `offered`; event status `published` or `registration_closed`; free seat means `capacity` null or `registeredCount + pendingOffersExcludingSelf < capacity` (Assumed: pending offers reserve seats so promote cannot steal an offered place); atomically becomes `registered`, `waitlistPosition` null, `registeredCount+1`, remaining waitlist dense renumbered (two-phase to respect unique index with offered tickets), pending seat offer for that registration cancelled/expired; audit action with reason optional. 409/422 with stable codes when full, not open, or wrong status.
- **AC-2**: Check in waitlist table shows a «Посадить» button per `waitlisted` or `offered` row when a seat is free for that row; after success the lists refresh.
- **AC-3**: `venues.metro` nullable text (max 80). Create/patch/list/detail admin + member venue payloads include it. Admin venue form has the field.
- **AC-4**: `memberships.admin_note` nullable text (max 2000). `GET /v1/admin/members/:id` returns `adminNote`; `PATCH /v1/admin/members/:id/note` (or patch body) updates it for `members.read` / membership admin roles. Never returned on catalog or member self profile. Audit on change.
- **AC-5**: No dues schema. Manual promote does not skip capacity and does not create a seat offer (staff seat is immediate).

## Decision

Enhance existing modules (`events`, `venues`, `membership`). Tracer Bullet per surface. Related: [0016](./0016-event-waitlist/index.md), [0072](./0072-admin-desk-for-pilot/index.md) AC-8 Deferred closure for these three items.

**Implementation skills**: nestjs-feature, nestjs-data, tdd

## Build plan

1. [ ] Migration: `venues.metro`, `memberships.admin_note`. → **AC-3**, **AC-4**
2. [ ] Contracts + venues/membership API/UI. → **AC-3**, **AC-4**
3. [ ] Store promote + service + admin check in button. → **AC-1**, **AC-2**, **AC-5**
4. [ ] Domain/unit tests for promote gate and note/metro parse. → **AC-1**, **AC-3**, **AC-4**

## Consequences

- Ops can seat from waitlist without breaking capacity invariants.
- Metro and notes are additive nullable columns (safe rollback of code).

## Follow-up

- Dues / paid membership after legal review.
- Swiss auto pairing still Deferred.
