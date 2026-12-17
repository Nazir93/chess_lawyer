# 0079. Admin desk QA polish

**Date**: 2026-12-17
**Status**: Proposed
**Scope feature**: 80

## Summary

После пилотного admin desk (0072) в журнале всё ещё сырые ID и английские имена таблиц, в настройках и шаблонах торчат технические слова, кнопки рассылки стоят вплотную. Эта спека закрывает этот шум без новых таблиц и без сегментов рассылки: сервер отдаёт человеческую подпись актёра, клиент показывает RU ярлыки сущностей и шаблонов, журнал грузится сразу, тексты BR и backup note чище.

## Requirements

**User stories**:

- As a superadmin, I want the audit journal to show who acted and what kind of object, in Russian, so that I can read the log without decoding UUIDs.
- As a superadmin, I want settings and message templates labeled in plain Russian, so that everyday ops do not depend on internal codes alone.
- As an admin, I want broadcast test and send buttons clearly separated, so that I do not hit the wrong action.

**Acceptance criteria**:

- **AC-1**: `GET /v1/admin/audit` items include `actorLabel` (display name, else membership number, else null). UI shows `actorLabel` when present, never only the first 8 UUID chars as the primary actor text.
- **AC-2**: Journal rows show a Russian label for known `entityType` values (`registrations`, `auth_sessions`, `events`, `memberships`, `venues`, `applications`, `invites`, `announcements`, `message_templates`, `roles`, `settings`, `files`, `tournaments`, `leads`, `erasure_requests`, and peers already written by the writer). Unknown types fall back to the raw string.
- **AC-3**: Opening the Audit → Journal tab loads the first page without requiring «Применить». Empty state shows only after the request finishes. «Применить» still refilters.
- **AC-4**: Settings copy: `auditBackupNote` does not say «фича 27»; BR04/BR07/BR14 titles and field hints avoid raw `auth_date` / `TTL` / `erasure` as the only human text (codes may stay beside titles). Message template list shows a Russian title per known key; technical `key` remains secondary (`code` or muted).
- **AC-5**: Broadcast tab: test and send buttons have visible spacing (gap ≥ 0.75rem) and are not flush against each other. No audience segments or send history in this feature.

## Decision

Enrich the existing audit list response and admin i18n/UI. No migrations. No broadcast segments. Tracer Bullet: contracts → audit list → admin journal → copy/CSS.

**Implementation skills**: nestjs-feature (response shape), develop/tdd for label helpers.

## Build plan

1. [ ] Extend `AuditLogItemSchema` with `actorLabel: z.string().nullable()`; OpenAPI regen if required. → **AC-1**
2. [ ] In audit list, batch resolve actor labels from `profiles.displayName` and `memberships.number` (read only, no ProfilesModule import to avoid cycle). → **AC-1**
3. [ ] Add `auditEntityLabel` (+ tests) and wire journal row; show actorLabel. → **AC-2**, **AC-1**
4. [ ] Journal: loading flag so empty text waits for fetch; keep auto load on tab enter. → **AC-3**
5. [ ] i18n polish for backup note and BR04/07/14; template title map in content UI. → **AC-4**
6. [ ] Broadcast `.row-actions` gap already global; ensure broadcast actions use a spaced row (class or local style). → **AC-5**

## Consequences

- Forensic UUID filters stay available; labels are additive.
- Template keys remain the storage identity; only presentation changes.
- Staging seed cleanup stays under feature 34 / `pre-launch-cleanup.md`, not this code feature.

## Follow-up

- Feature 81: event and announcement media uploads.
- Feature 82: waitlist promote, metro, notes.
- Broadcast segments / history when ops ask (still Deferred from 0072 AC-8).

## Rationale

Chosen path matches the engineer confirmed recommendations: server side labels, UI/copy only for templates and BR wording, no hard delete, no segments. Related: [0072](./0072-admin-desk-for-pilot/index.md).
