# 0029. Объявления и шаблоны сообщений (A10)

**Date**: 2026-11-28
**Status**: Accepted

## Summary

Админ публикует клубные объявления: они видны на главной и уходят в центр уведомлений (и в бота по матрице каналов). Тексты бота и рассылок правятся в админке без деплоя. Ручная рассылка только с выбранным основанием и записью в аудит. В MVP нет постов в клубный чат (Q14).

## Requirements

**User stories**:

- Как администратор, я публикую объявление и члены видят его на S06 и в S16.
- Как администратор, я правлю шаблоны анонса/отмены мероприятия и прочих уведомлений без разработчика.
- Как администратор, я запускаю ручную рассылку только с допустимым основанием; отказ от каналов у члена соблюдается по матрице ниже.
- Как член, я вижу до трёх последних опубликованных объявлений на главной и могу открыть ленту и карточку.

**Acceptance criteria**:

- **AC-1** Announcements CRUD (admin): `POST/GET/PATCH /v1/admin/announcements`, `POST …/:id/publish`, `POST …/:id/unpublish`. Fields: `title` (1–200), `body` (1–8000, plain text; no HTML). Draft = `publishedAt` null and `unpublishedAt` null. Publish sets `publishedAt = now`, clears `unpublishedAt`. Unpublish sets `unpublishedAt = now` (row kept). Re-publish from unpublished allowed; **fan-out only when `notify=true` query/body flag** (default: `true` on first publish from draft, **`false` on re-publish**). List: cursor by `createdAt desc, id desc`, filter `status=draft|published|unpublished` (derived from timestamps). Schemas: admin item/detail expose `id, title, body, status, publishedAt, unpublishedAt, authorId, createdAt, updatedAt`. PATCH on published/unpublished edits title/body only (no re-notify); empty PATCH → 422; audit `ANNOUNCEMENT_UPDATE` with changed field names (not full diff), same txn as write. Audit also: `ANNOUNCEMENT_PUBLISH`, `ANNOUNCEMENT_UNPUBLISH`. Policy: `client==="admin"` + `AdminClientPolicy.adminSurface`. Page size default 20, max 50.
- **AC-2** Member reads: `GET /v1/announcements` (paginated, only `publishedAt not null` and `unpublishedAt is null`, order `publishedAt desc, id desc`), `GET /v1/announcements/:id` same visibility (404 if hidden). List items: `id, title, bodyPreview, publishedAt`; detail: full `body` plus those fields. `bodyPreview`: collapse whitespace/newlines to single spaces, cut to ≤159 Unicode code points + `…` when longer (domain helper + tests). `Cache-Control: no-store`. Auth: reuse **`membership.readHome`** (no new matrix key); non-active → empty home section / 403 on feed. Home `sections.announcements`: up to **3** latest published (`id, title, publishedAt, bodyPreview`); empty array when none. Web: S06 list + **feed page** `/announcements` + **detail** `/announcements/:id` (empty and 404 i18n states).
- **AC-3** Publish fan-out: on successful publish **with notify**, same DB transaction writes outbox `announcement.published` with payload `{ announcementId, title, body, publishedAt, idempotencyKey: announcement.published:{id}:{publishedAt} }`. Consumer (at consume time):
  1. Re-check announcement still published via `content` public read (if unpublished → claim done, no send).
  2. Enumerate recipients with **`MembershipService` paged active user ids** (`id > cursor`, stable order; extend `listActiveBasics` or add `listActiveUserIds({ cursor, limit })`). Edge `notifications → membership` already exists; **no** `content → membership`.
  3. Render `club.announcement` wrapper template with `{{title}}`, `{{body}}` (DB row else `DEFAULT_TEMPLATES` fallback).
  4. Fan-out **in_app always** to active members; **bot/push per channel matrix** (below). Bot text truncated to **3800** chars + ellipsis if needed; in_app keeps full body. Push: eligible; body = announcement **title** only (no full body in push).
  5. Deep link: extend `NotificationLinkSchema` with `kind: "announcement"` + `announcementId`; web opens detail route; bot button uses same.
  6. Chunk **25** recipients per worker tick; on Telegram 429 honor `retry_after` then continue; partial failure safe via existing dispatch idempotency `(userId, operation, key)`. Idempotent per outbox claim. No club-chat send (Q14).
- **AC-4** Message templates: table `message_templates` owned by **`notifications`**. Columns: `key` (unique text PK/unique), `body` text with `{{placeholder}}`, `updatedAt`, `updatedBy` (**no `channel` column**). One body per key for bot and in_app; push stays short/title-based in code.
  - Seed keys (exact, match existing template ids): `application.submitted`, `application.needs_info`, `application.approved`, `application.rejected`, `registration.created`, `registration.cancelled`, `registration.waitlisted`, `seat_offer.created`, `event.cancelled`, `event.updated`, `event.reminder.24h`, `event.reminder.2h`, `membership.suspended`, `membership.terminated`, `membership.restored`, `club.announcement`, `broadcast.manual`, plus editable stubs `event.announce` (Follow-up wire) marked `editable:true` / `wired:false` in registry.
  - Registry in code: `key → { allowedPlaceholders[], editable, wired, defaultBody }`. Single `DEFAULT_TEMPLATES` map is source of truth for fallback **and** idempotent startup seeder (`onConflictDoNothing`); migration creates empty table only.
  - Admin: `GET /v1/admin/message-templates` (items include `key, body, defaultBody, allowedPlaceholders, wired, updatedAt`), `PATCH /v1/admin/message-templates/:key` `{ body }` (only if `editable`; empty body 422; unknown placeholder 422; known placeholder with null/missing value renders as empty string; unknown names left intact). Single-pass replace (values containing `{{x}}` not re-expanded). Template body max **4000** chars. Audit `MESSAGE_TEMPLATE_UPDATE` (key, old/new body length). Delivery: DB row else `DEFAULT_TEMPLATES`. Existing consumers keep TS copy until their key is loaded; **this slice wires resolve-with-fallback for `club.announcement`, `broadcast.manual`, and optionally event cancel/update/reminder keys already in the event consumer**; other keys are editable in admin but consumers may still use TS until a follow-up migrates them (registry `wired` flag). Placeholders for event keys reuse existing event-notify formatters (Europe/Moscow display, Russian format/timeControl labels, `registerUrl` = `APP_ORIGIN` + event path, `reason` from cancel payload). Cache: load templates once per consumer tick (map in memory for that batch).
- **AC-5** Manual broadcast: `GET /v1/admin/broadcasts/preview` → `{ recipientEstimate }` (COUNT active memberships). `POST /v1/admin/broadcasts` body `{ reason: club_notice|event_reminder_extra|safety|other, note: string(1–500), title: string(1–200), body: string(1–8000) }` + header `Idempotency-Key`. Note always required (including `other`). Optional `eventId` **out of scope** (free-text note covers reminder context). Idempotency scope `(adminUserId, broadcast.send, key)`: **replay returns stored 200 response** (repo convention), not 409; same key + different body → 409 conflict. Response `{ id: outboxMessageId, recipientEstimate }` (estimate from COUNT in same request txn). Audit at request: `BROADCAST_SEND` with reason, note, estimate (no recipient PII). Consumer writes `BROADCAST_DELIVERED` with sent/skipped/failed counts after fan-out. Outbox `broadcast.requested`; render `broadcast.manual` wrapper `{{title}}\n\n{{body}}`; fan-out like AC-3 with channel matrix by `reason`. Rate: existing admin throttle; no cooldown beyond that (document accidental double-send risk).
- **AC-6** Admin UI A10 «Контент»: nav ready; tabs Объявления | Шаблоны | Рассылка. Announcements: list/filters, create draft, edit, publish/unpublish (show notify checkbox on re-publish). Templates: list keys (show unwired badge), edit body, save, show default. Broadcast: preview count → form reason/note/title/body → confirm. i18n; organizer nav unchanged (no A10). Web member feed + detail. `pnpm contracts:openapi`; typecheck/depcruise green. Patch 0001 if `home → content` edge missing; confirm `notifications → membership` on map.

### Channel matrix (bot / push)

| Trigger                          | in_app | bot                     | push                                           |
| -------------------------------- | ------ | ----------------------- | ---------------------------------------------- |
| `club.announcement`              | always | always (if telegram id) | if `webPush` pref + subscribed                 |
| broadcast `safety`               | always | always                  | if subscribed (ignore webPush opt-out)         |
| broadcast `club_notice`          | always | always                  | if `webPush` + subscribed                      |
| broadcast `event_reminder_extra` | always | if `eventReminders`     | if `eventReminders` and `webPush` + subscribed |
| broadcast `other`                | always | always                  | if `webPush` + subscribed                      |

Domain pure function + tests. Suspended/terminated never in recipient set (active only at consume time). No separate `erased` membership status; bot skips when no telegram id (existing dispatch).

## Decision

**Chosen option**: Full A10 Tracer Bullet. `content` owns announcements (+ home/list APIs + outbox on publish). `notifications` owns `message_templates`, broadcast endpoint, and all delivery consumers. Wrapper templates render title/body; outbox carries announcement/broadcast ids + raw title/body for re-check. Soft unpublish via `unpublished_at`. S06 shows 3 latest. Broadcast reasons closed enum + note. Q14: no club chat posts. No `channel` column. Prefs via matrix above. Re-publish silent by default.

**Assumed**:

- Plain text only (newlines preserved in UI; preview collapses whitespace).
- Template seed bodies copy current Russian strings from code (fictional club voice; no real member names). Bot/notification copy may live in `DEFAULT_TEMPLATES` inside `notifications` (operational delivery strings), distinct from `packages/i18n` UI chrome; note in Follow-up for AGENTS clarification.
- Optional event “send announce template” button deferred; `event.announce` editable but `wired:false`.
- Large club: 25 recipients/tick; existing outbox retry covers partial failure.

**Implementation skills**: `nestjs-feature` · `telegram-bots` (delivery only) · `tdd` for prefs/idempotency/preview seams

## Feature design

### Data model sketch

**announcements** (existing + migration):

| Column         | Type               | Notes                         |
| -------------- | ------------------ | ----------------------------- |
| id             | uuid PK            |                               |
| title          | text not null      |                               |
| body           | text not null      |                               |
| published_at   | timestamptz null   | set on publish                |
| unpublished_at | timestamptz null   | **new**; set on unpublish     |
| author_id      | uuid null FK users |                               |
| created_at     | timestamptz        |                               |
| updated_at     | timestamptz        | **new**; set on patch/publish |

Index: `(published_at desc, id desc)` partial where published and not unpublished.

**message_templates** (new, notifications):

| Column     | Type               | Notes                    |
| ---------- | ------------------ | ------------------------ |
| key        | text PK/unique     | e.g. `club.announcement` |
| body       | text not null      | placeholders             |
| updated_at | timestamptz        |                          |
| updated_by | uuid null FK users |                          |

### State transitions

Announcement: `draft` → `published` (publish, notify default true) → `unpublished` (unpublish). Re-publish: clears `unpublished_at`, new `publishedAt`; notify default false. No delete endpoint in MVP.

### API surface

| Endpoint                                | Method | Key inputs                                  | Key outputs                 | Auth                | Key errors               |
| --------------------------------------- | ------ | ------------------------------------------- | --------------------------- | ------------------- | ------------------------ |
| `/v1/admin/announcements`               | GET    | cursor, status?, limit?                     | items, nextCursor           | adminSurface        | 401/403                  |
| `/v1/admin/announcements`               | POST   | title, body                                 | detail                      | adminSurface        | 422                      |
| `/v1/admin/announcements/:id`           | PATCH  | title?, body?                               | detail                      | adminSurface        | 404, 422                 |
| `/v1/admin/announcements/:id/publish`   | POST   | notify?                                     | detail                      | adminSurface        | 409 if already published |
| `/v1/admin/announcements/:id/unpublish` | POST   | —                                           | detail                      | adminSurface        | 409 if not published     |
| `/v1/announcements`                     | GET    | cursor, limit?                              | items (preview), nextCursor | membership.readHome | 401/403                  |
| `/v1/announcements/:id`                 | GET    | —                                           | detail                      | membership.readHome | 404                      |
| `/v1/admin/message-templates`           | GET    | —                                           | items + defaultBody         | adminSurface        |                          |
| `/v1/admin/message-templates/:key`      | PATCH  | body                                        | item                        | adminSurface        | 404, 422                 |
| `/v1/admin/broadcasts/preview`          | GET    | —                                           | recipientEstimate           | adminSurface        |                          |
| `/v1/admin/broadcasts`                  | POST   | reason, note, title, body + Idempotency-Key | `{ id, recipientEstimate }` | adminSurface        | 422, 409 body mismatch   |

Home: replace stub `z.never()` with announcement summary array.

### Value sourcing

| Action                     | Value                                     | Source                                                                |
| -------------------------- | ----------------------------------------- | --------------------------------------------------------------------- |
| S06 list                   | top 3 published                           | `ContentService.listPublishedForHome(3)`                              |
| Member feed / detail       | pages / row                               | `announcements` where published & not unpublished                     |
| bodyPreview                | string                                    | domain helper on body                                                 |
| Publish notify title/body  | strings                                   | announcement row → wrapper template `club.announcement`               |
| Template edit              | body                                      | `message_templates` via notifications admin API                       |
| Template default           | defaultBody                               | `DEFAULT_TEMPLATES` registry                                          |
| Event/application bot text | string                                    | DB template by key else `DEFAULT_TEMPLATES` / existing TS until wired |
| Broadcast recipients       | active user ids                           | `MembershipService.listActiveUserIds` at consume time                 |
| Broadcast estimate         | count                                     | COUNT active in request txn                                           |
| Broadcast prefs skip       | booleans                                  | channel matrix + profile prefs                                        |
| Audit broadcast            | reason, note, estimate / delivered counts | request + consumer                                                    |
| Deep link                  | announcement id                           | `NotificationLink` kind announcement                                  |
| Unpublish race             | skip send                                 | consumer re-read content before fan-out                               |
| Q14 chat                   | —                                         | not called                                                            |

### Module edges

| Module                         | Change                                                                                                                                             |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `content`                      | Announcements CRUD/member APIs; outbox `announcement.published`; depends access, audit; **not** membership                                         |
| `notifications`                | `message_templates` + admin + broadcast + preview; consumers; `notifications → membership` for active ids; content public read for unpublish check |
| `home`                         | Fill announcements from content public API (`home → content`)                                                                                      |
| `access`                       | Reuse `membership.readHome` for member announcement routes                                                                                         |
| contracts / i18n / admin / web | Schemas (incl. link kind), A10 UI, S06 + feed/detail                                                                                               |

### Key invariants

- Only `notifications` sends Telegram/push.
- Unpublished announcements never appear on member APIs or home; late unpublish skips pending fan-out after re-check.
- Broadcast and publish fan-out are idempotent via outbox + Idempotency-Key replay.
- Suspended/terminated members are not in active recipient set at consume time.

### Security model

- Admin mutations: adminSurface + audit.
- Member reads: active membership via `membership.readHome`; no draft leakage.
- Broadcast note/reason required; audit immutable append.
- Rate limit: existing admin and member throttles.

### Configuration required

- No new env vars (Q14 chat remains optional `TELEGRAM_CLUB_CHAT_ID` unused here).

### Failure & edge cases

- Publish twice while already published → 409.
- Unpublish draft → 409.
- Template missing key → 404 on PATCH; delivery uses code fallback.
- Zero active members → publish still 200; consumer no-ops.
- Partial bot failures: existing notify-dispatch retry/claim; 429 → wait `retry_after`.
- Unpublish before consume → no sends.
- Idempotent broadcast replay → same `{ id, recipientEstimate }`.
- S16 item after unpublish: open detail → 404 with i18n “больше недоступно”.

### Critical tests

| Scenario                                              | AC         |
| ----------------------------------------------------- | ---------- |
| Publish → home shows item; unpublish → gone           | AC-1, AC-2 |
| Member GET never returns draft                        | AC-2       |
| Outbox written once per notify publish                | AC-3       |
| Re-publish default notify=false → no outbox           | AC-3       |
| Unpublish before consume → no fan-out                 | AC-3       |
| Suspended after publish before consume → not notified | AC-3, AC-5 |
| Template PATCH then delivery uses new body            | AC-4       |
| Code fallback when row absent                         | AC-4       |
| Unknown placeholder 422; null value → empty           | AC-4       |
| Broadcast without reason → 422; replay same key → 200 | AC-5       |
| Channel matrix prefs                                  | AC-3, AC-5 |
| Preview count matches active                          | AC-5       |
| Admin A10 tabs + member feed smoke                    | AC-6       |

## Build plan

1. [x] Migration: `unpublished_at` + `updated_at` on announcements; create `message_templates`; startup seeder from `DEFAULT_TEMPLATES` → **AC-1**, **AC-4**
2. [x] `content` announcements service/HTTP + contracts + home + member feed/detail routes + outbox on notify publish + public read for consumer → **AC-1**, **AC-2**, **AC-3**
3. [x] `notifications` templates admin + registry/resolve; channel matrix; announcement/broadcast consumers (chunk 25, unpublish re-check, deep link) → **AC-3**, **AC-4**, **AC-5**
4. [x] Broadcast preview + POST + idempotency replay + dual audit → **AC-5**
5. [x] Admin A10 UI + Web S06/feed/detail + i18n + OpenAPI + 0001 edges → **AC-6**
6. [x] Tests: visibility, notify flags, template fallback/validation, matrix, broadcast replay, suspend-before-consume → **AC-2**–**AC-5**

## Consequences

**Positive**: S06 complete; ops edit copy without deploys; broadcasts audited; module boundaries kept; prefs matrix explicit.

**Negative / tradeoffs**: Larger slice; dual ownership on one admin screen; in_app-always may surprise quiet members; not all template keys wired to consumers in this slice.

## Follow-up

- [ ] Admin button “send event announce/cancel template” from A06 (refs 03/37); set `event.announce` `wired:true`
- [ ] Migrate remaining consumers fully onto DB templates
- [ ] Club chat publish when Q14 stage 2
- [ ] Markdown / photo attachments on announcements
- [ ] Per-member “club announcements” opt-out if product asks
- [ ] Clarify AGENTS: delivery copy in `DEFAULT_TEMPLATES` vs UI i18n
- [ ] Chunked fan-out metrics / dead-letter UI
- [ ] Optional per-admin broadcast cooldown

## Rationale

See [rationale.md](./rationale.md).
