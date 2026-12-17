# 0080. Media on events and announcements

**Date**: 2026-12-17
**Status**: In Progress
**Scope feature**: 81

## Summary

Сейчас карточки мероприятий берут обложку только с площадки (0072 AC-6), а у объявлений картинки нет. Админы на staging ждут поля загрузки. Решение: отдельные nullable ссылки на файлы у события и объявления, загрузка через уже существующий `POST /v1/files` с `kind=venue` (тот же пайплайн sharp/WebP и лимиты 0013), без нового enum. В Mini App обложка события = своя, иначе площадки.

## Requirements

**User stories**:

- As an admin, I want to upload a cover on the event form so that evening cards are not stuck with the venue photo only.
- As an admin, I want an optional image on an announcement draft so that club notices can show a visual.
- As a member, I want event cards to show the event cover when set, otherwise the venue cover (S08).

**Acceptance criteria**:

- **AC-1**: Migration adds nullable `events.cover_file_id` and `announcements.image_file_id` (FK to `files.id`, ON DELETE SET NULL). No new `file_kind` values; covers use existing `kind=venue` files from admin upload.
- **AC-2**: Admin event create/patch accept optional `coverFileId` (null clears). Admin UI A06 has cover upload + preview + clear, same limits/errors as venues.
- **AC-3**: Admin announcement create/patch accept optional `imageFileId`. Content UI shows upload + preview + clear on create/edit.
- **AC-4**: Member/admin event list and detail `coverFileId` resolves as `event.cover_file_id ?? venue.cover_file_id`. Existing clients keep working.
- **AC-5**: Announcement list/detail for admin (and member feed if it exposes media) include `imageFileId` / content URL pattern consistent with other file previews. Unpublished drafts keep the image for editors.
- **AC-6**: Attaching a file that is missing, soft deleted, or not `kind=venue` returns 422 with a stable code. Audit continues to use existing FILE_UPLOAD / EVENT_UPDATE / ANNOUNCEMENT_* actions (metadata may include cover ids).

## Decision

Fix in place on 0013 files + 0014 events + 0029 content. Reuse venue file kind to avoid Postgres enum migration risk. Effective cover coalescing lives in the events application layer (single place). Tracer Bullet: migration → contracts → API → admin upload UI → member cover coalesce (already partially wired on detail).

**Implementation skills**: nestjs-data, nestjs-feature, tdd

## Build plan

1. [x] Drizzle migration for the two nullable FKs. → **AC-1**
2. [x] Contracts: event create/patch `coverFileId`; announcement create/patch + list item `imageFileId`. → **AC-2**, **AC-3**, **AC-5**
3. [x] Events store/service: persist cover; expose coalesced `coverFileId` on list/detail. → **AC-4**, **AC-6**
4. [x] Announcements service/HTTP: persist and return `imageFileId`. → **AC-3**, **AC-5**, **AC-6**
5. [x] Admin EventsPage + ContentPage upload controls (reuse venue upload helper). → **AC-2**, **AC-3**
6. [x] Tests: coalesce unit; reject bad file id; admin contract parse. → **AC-4**, **AC-6**

## Migration plan

**Strategy**: no migration needed beyond additive nullable columns (one deploy).
**Phases**:

1. Add columns nullable, deploy API that reads/writes them.
2. Admin UI starts uploading.

**Rollback**: revert deploy; columns may remain unused.
**Risks**: none for existing rows (null means venue fallback).

## Consequences

- Event specific art no longer blocked on venue inheritance.
- `kind=venue` name is slightly overloaded; a later cleanup can rename kinds if ops care.
- Feature 82 (metro/notes/waitlist) stays separate.

## Follow-up

- Optional dedicated `file_kind` values `event` / `announcement` if storage layout must diverge.
- Member announcement feed image if not already shown.

## Rationale

Engineer confirmed media after desk polish. Related: [0013](./0013-venues-files/index.md), [0072](./0072-admin-desk-for-pilot/index.md) AC-6 (superseded for event own cover by this feature), [0073](./0073-a06-event-form.md).
