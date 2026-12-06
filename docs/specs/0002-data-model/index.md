# 0002. Модель данных: PostgreSQL схема клуба по ТЗ §13

**Date**: 2026-11-26
**Status**: Accepted

## Summary

Одна целевая схема PostgreSQL 17 на все сущности ТЗ 1.1 (раздел 13), с первичными ключами UUID v7 (генерация только в application), жёсткими уникальными ограничениями и явными enum статусов из §3.3. Модули Nest владеют своими таблицами; `audit_logs` и `rating_ledger` только дописываются. Кэш рейтинга пишет только модуль `rating`. ПДн при удалении (Q16 / BR14) стираются hard delete; членство и партии остаются с маркером «Удалённый участник». BR01–BR16 в `business_rules`. Одна forward миграция Drizzle до срезов; откат = restore из бэкапа (NFR07), не down-SQL.

## Requirements

**User stories**:

- Как разработчик среза, я хочу уже существующую схему без ломающих миграций на сущностях ТЗ, чтобы срез 1 и дальше только наполняли данные.
- Как администратор, я хочу, чтобы уникальность `telegram_id`, членского номера и пары (мероприятие, член) гарантировала БД, а не приложение.
- Как оператор ПДн, я хочу, чтобы удаление по запросу стирало профиль и контакты, а рейтинговая история оставалась обезличенной.

**Acceptance criteria**:

- **AC-1**: Миграция создаёт все таблицы этой спеки (ТЗ §13 + `business_rules` + infra tables), PK `uuid` с UUID v7 из application.
- **AC-2**: Уникальности из раздела Uniques ниже enforced в БД (включая `NULLS NOT DISTINCT` для `roles` и partial uniques).
- **AC-3**: Все status/type колонки — pg enum с точными значениями из раздела Enums; application валидирует переходы; аудит на каждый переход вне черновика.
- **AC-4**: `games_results` версионируются (`lineage_id` + `version`, одна current-строка); `tournaments.status` выражает draft→submitted→published→corrected; `rating_ledger` append-only с `calculation_run_id`; кэш рейтинга только в `member_ratings` (владелец `rating`).
- **AC-5**: Erasure matrix ниже исполнима; leads purge по BR15; технические TTL таблицы ниже.
- **AC-6**: Владельцы таблиц как в Module ownership; `rating` единственный пишет `member_ratings` и `rating_ledger`.
- **AC-7**: Seed BR01–BR16 (ТЗ §4 + BR15/BR16) в `business_rules`; Zod-схема value на чтении в `settings`.
- **AC-8**: Forward migrate на пустой Postgres из compose; `drizzle-kit check` / typecheck зелёные; down не генерируется — rollback = restore snapshot.

## Decision

**Chosen option**: Полная схема одной forward миграцией; UUID v7 app-side; hard delete ПДн + сохранение membership/игр с anonymized display; `registrations.status` источник истины для waitlist/offer; вместимость через `registered_count` + `FOR UPDATE` на `events`; MFA TOTP-таблица заложена, логика во фиче 5/7.

**Implementation skills**: `nestjs-data` · `domain-modeling` · `tdd`

## Data model

### Conventions

| Правило                           | Значение                                                                           |
| --------------------------------- | ---------------------------------------------------------------------------------- |
| PK                                | `id uuid` PRIMARY KEY; UUID v7 **только в application** (PG17 без native `uuidv7`) |
| Время                             | `timestamptz` UTC                                                                  |
| Рейтинг                           | `integer`                                                                          |
| JSON                              | `jsonb` для нестабильных форм                                                      |
| Soft delete                       | Только `files.deleted_at`, `venues.archived_at`                                    |
| QR / initData replay (BR07, BR04) | **Valkey** с TTL, не таблицы Postgres                                              |
| Участники турнира                 | Строки `registrations` со статусом `registered` / `attended` / `no_show`           |

### Enums (exact values)

| Column                          | Values                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------ |
| `users.status`                  | `active`, `blocked`                                                                        |
| `auth_sessions.client`          | `miniapp`, `pwa`, `admin`                                                                  |
| `consents.document`             | `privacy_policy`, `membership_consent`, `lead_consent`                                     |
| `invites.kind`                  | `named`, `group`                                                                           |
| `invites.status`                | `active`, `exhausted`, `expired`, `revoked`                                                |
| `applications.status`           | `draft`, `submitted`, `needs_info`, `approved`, `rejected`, `withdrawn`                    |
| `memberships.status`            | `active`, `suspended`, `terminated`                                                        |
| `memberships.type`              | `regular`, `honorary_only`                                                                 |
| `roles.role`                    | `organizer`, `admin`, `superadmin`                                                         |
| `roles.scope_type`              | `global`, `event`                                                                          |
| `files.kind`                    | `avatar`, `venue`                                                                          |
| `events.type`                   | `club_night`, `tournament`, `lecture`, `other`                                             |
| `events.status`                 | `draft`, `published`, `registration_closed`, `completed`, `cancelled`                      |
| `registrations.status`          | `registered`, `waitlisted`, `offered`, `offer_expired`, `cancelled`, `attended`, `no_show` |
| `seat_offers.status`            | `pending`, `accepted`, `expired`, `cancelled`                                              |
| `tournaments.system`            | `swiss`, `round_robin`, `free_play`                                                        |
| `tournaments.rating_policy`     | `rated`, `unrated`                                                                         |
| `tournaments.status`            | `draft`, `submitted`, `published`, `corrected`                                             |
| `games_results.result`          | `white_win`, `black_win`, `draw`, `forfeit_white`, `forfeit_black`, `bye`                  |
| `notifications.channel`         | `in_app`, `bot`, `push`                                                                    |
| `notifications.delivery_status` | `pending`, `sent`, `failed`, `skipped`                                                     |
| `leads.contact_kind`            | `telegram`, `phone`                                                                        |
| `leads.status`                  | `new`, `contacted`, `invited`, `declined`, `spam`                                          |
| `leads.source`                  | `site_form`, `manual`, `other`                                                             |

`tournaments.status` цикл: `draft` → `submitted` → `published`; из `published` → `corrected` (новая версия результатов + пересчёт), затем снова `published` после принятия. Рейтинг (BR12) считается только когда статус `published` (после выхода из `corrected` тоже `published`).

### Module ownership

| Module                              | Tables                                                    |
| ----------------------------------- | --------------------------------------------------------- |
| `auth`                              | `users`, `auth_sessions`, `admin_mfa`, `telegram_updates` |
| `access`                            | `roles`                                                   |
| `invites`                           | `invites`, `invite_redemptions`                           |
| `applications`                      | `applications`, `application_messages`                    |
| `membership`                        | `memberships`                                             |
| `profiles`                          | `profiles`, `consents`                                    |
| `venues`                            | `venues`                                                  |
| `files`                             | `files`                                                   |
| `events`                            | `events`, `registrations`, `seat_offers`                  |
| `tournaments`                       | `tournaments`, `games_results`                            |
| `rating`                            | `rating_ledger`, `member_ratings`                         |
| `notifications`                     | `notifications`, `push_subscriptions`                     |
| `content`                           | `announcements`                                           |
| `leads`                             | `leads`                                                   |
| `audit`                             | `audit_logs`                                              |
| `settings`                          | `business_rules`                                          |
| server infra (`apps/server/src/db`) | `outbox_messages`, `idempotency_keys`                     |

`outbox_messages` shape aligns with `@nestjs/outbox` when that package is wired; until then this table is the contract. Webhook dedup (`telegram_updates`) owned by `auth` (identity channel). Lead delete on invite redemption: `invites` emits outbox → `leads` handler deletes (no cross-module write).

### Entities

| Entity                 | Key fields                                                                                                                                                                                                                                                              | Notes                                                                                                                                                                                                                                         |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                | `telegram_id bigint UNIQUE NOT NULL`, `telegram_username`, `created_at`, `last_login_at`, `status`, `erased_at`                                                                                                                                                         | After erasure: keep row, `erased_at` set, username null; **keep `telegram_id`** for Q02 reapply / ban checks                                                                                                                                  |
| `auth_sessions`        | `user_id`, `client`, `token_hash` UNIQUE, `created_at`, `expires_at`, `revoked_at`, `last_seen_at`                                                                                                                                                                      | Cookie stores opaque id; lookup by `token_hash`. Policy: BR05 member sliding 30d; BR06 admin 8h + idle 30m (values from `business_rules`). At most one **active** session per (`user_id`, `client`) enforced in app + partial unique optional |
| `admin_mfa`            | `user_id` UNIQUE, `totp_secret_encrypted`, `backup_codes_hash`, `enabled_at`                                                                                                                                                                                            | Schema now; verify flows in features 5/7                                                                                                                                                                                                      |
| `consents`             | `user_id`, `document`, `version`, `accepted_at`, `revoked_at`                                                                                                                                                                                                           | UNIQUE (`user_id`, `document`, `version`)                                                                                                                                                                                                     |
| `invites`              | `code_hash` UNIQUE, `kind`, `intended_for`, `created_by`, `expires_at`, `max_uses`, `used_count`, `status`, `revoked_at`                                                                                                                                                | CHECK (`used_count >= 0 AND used_count <= max_uses`)                                                                                                                                                                                          |
| `invite_redemptions`   | `invite_id`, `user_id`, `redeemed_at`                                                                                                                                                                                                                                   | UNIQUE (`invite_id`, `user_id`)                                                                                                                                                                                                               |
| `applications`         | `user_id`, `invite_id`, `candidate_data jsonb`, `status`, `reviewer_id`, `decision_reason`, `submitted_at`, `decided_at`, timestamps                                                                                                                                    | Partial UNIQUE one open app: (`user_id`) WHERE status IN (`draft`,`submitted`,`needs_info`)                                                                                                                                                   |
| `application_messages` | `application_id`, `author_id`, `body`, `created_at`                                                                                                                                                                                                                     |                                                                                                                                                                                                                                               |
| `memberships`          | `user_id` UNIQUE, `number` UNIQUE, `type`, `honorary bool`, `start_date`, `end_date`, `status`                                                                                                                                                                          | Number from `membership_number_seq` → format `LCC-####` (Q13). **No rating columns here**                                                                                                                                                     |
| `member_ratings`       | `member_id` PK/FK, `lcc_rating int NOT NULL DEFAULT 1200`, `rated_games_count int NOT NULL DEFAULT 0`, `updated_at`                                                                                                                                                     | Owner `rating` only                                                                                                                                                                                                                           |
| `profiles`             | `user_id` PK/FK, `display_name`, `avatar_file_id`, `about`, `profession`, `specialization`, `external_rating`, `external_rating_url`, `visibility_flags jsonb`, `language`, `notification_prefs jsonb`                                                                  | `contact_visible` from ТЗ §13 lives inside `visibility_flags.telegram` (bool); other flags: `show_in_catalog`, `about`, `profession`                                                                                                          |
| `roles`                | `user_id`, `role`, `scope_type`, `scope_id`, `granted_by`, `granted_at`                                                                                                                                                                                                 | UNIQUE NULLS NOT DISTINCT (`user_id`, `role`, `scope_type`, `scope_id`)                                                                                                                                                                       |
| `venues`               | `name`, `address`, `map_url`, `cover_file_id`, `created_by`, `archived_at`                                                                                                                                                                                              |                                                                                                                                                                                                                                               |
| `files`                | `owner_id`, `kind`, `storage_key`, `mime`, `size_bytes`, `created_at`, `deleted_at`                                                                                                                                                                                     |                                                                                                                                                                                                                                               |
| `events`               | `type`, `title`, `venue_id`, `description`, `start_at`, `cutoff_at`, `capacity` nullable, `registered_count int NOT NULL DEFAULT 0`, `status`, `cancel_reason`, `free_play_after`, `created_by`                                                                         | Capacity: transaction locks event row `FOR UPDATE`, check `registered_count < capacity` (null capacity = unlimited), then increment                                                                                                           |
| `registrations`        | `event_id`, `member_id` → `memberships.id`, `status`, `waitlist_position`, `created_at`, `checked_in_at`                                                                                                                                                                | UNIQUE (`event_id`, `member_id`). **SoT for waitlist/offer lifecycle.** Partial UNIQUE (`event_id`, `waitlist_position`) WHERE position IS NOT NULL                                                                                           |
| `seat_offers`          | `registration_id`, `offered_at`, `expires_at`, `status`                                                                                                                                                                                                                 | Outcome only; registration moves to `offered` / `registered` / `offer_expired`. Partial UNIQUE one pending offer per registration WHERE status = `pending`                                                                                    |
| `tournaments`          | `event_id` UNIQUE, `system`, `time_control text`, `rounds int`, `tiebreaks jsonb`, `rating_policy`, `status`, `published_at`, `published_by`                                                                                                                            | `tiebreaks` shape: ordered array of codes e.g. `["buchholz","berger","wins"]` — exact list fixed in feature 21                                                                                                                                |
| `games_results`        | `tournament_id`, `lineage_id uuid`, `version int`, `round_no` nullable, `board_no` nullable, `white_member_id` → memberships nullable, `black_member_id` nullable, `result`, `is_rated`, `is_current bool`, `created_by`, `created_at`, `supersedes_id` UNIQUE nullable | INSERT-only versions; partial UNIQUE (`lineage_id`) WHERE `is_current`; null member = bye **or** erased (distinguish via `users.erased_at` / membership still present with erased user)                                                       |
| `rating_ledger`        | `member_id` → memberships nullable, `tournament_id`, `calculation_run_id uuid`, `old_rating`, `delta`, `new_rating`, `calculated_at`, `formula_version`                                                                                                                 | Append-only; run id groups a publish recalculation                                                                                                                                                                                            |
| `notifications`        | `user_id`, `channel`, `template`, `payload jsonb`, `delivery_status`, `attempts`, `read_at`, timestamps                                                                                                                                                                 |                                                                                                                                                                                                                                               |
| `push_subscriptions`   | `user_id`, `endpoint` UNIQUE, `keys jsonb`, `created_at`, `revoked_at`                                                                                                                                                                                                  |                                                                                                                                                                                                                                               |
| `announcements`        | `title`, `body`, `published_at`, `author_id`                                                                                                                                                                                                                            |                                                                                                                                                                                                                                               |
| `leads`                | `name`, `contact_kind`, `contact_value`, `contact_hash` UNIQUE, `practice_area`, `chess_level`, `comment`, `consent_version`, `source`, `utm jsonb`, `status`, `admin_note`, `invite_id`, `created_at`, `status_changed_at`                                             |                                                                                                                                                                                                                                               |
| `idempotency_keys`     | `key`, `user_id`, `operation`, `response jsonb`, `created_at`                                                                                                                                                                                                           | UNIQUE (`user_id`, `operation`, `key`)                                                                                                                                                                                                        |
| `audit_logs`           | `actor_id` nullable, `action text`, `entity_type`, `entity_id`, `reason`, `created_at`, `metadata jsonb`                                                                                                                                                                | Append-only; `action` free text codes owned by audit module glossary                                                                                                                                                                          |
| `business_rules`       | `code` UNIQUE, `value jsonb`, `updated_at`, `updated_by`                                                                                                                                                                                                                | See BR value shapes                                                                                                                                                                                                                           |
| `outbox_messages`      | `topic`, `payload jsonb`, `created_at`, `published_at`                                                                                                                                                                                                                  | id used as BullMQ jobId                                                                                                                                                                                                                       |
| `telegram_updates`     | `update_id` PK bigint, `received_at`                                                                                                                                                                                                                                    |                                                                                                                                                                                                                                               |

### Sequences

- `membership_number_seq` START 1 — format `LCC-` + pad 4 (expand to 5 after 9999 per Q13). Never reuse.

### Relationships

- `users` 1—0..1 `memberships` · 1—1 `profiles` · 1—N `auth_sessions` · 1—0..1 `admin_mfa` · 1—N `roles`
- `memberships` 1—1 `member_ratings`
- `invites` 1—N redemptions / applications
- `events` N—1 `venues` · 1—N `registrations` · 1—0..1 `tournaments`
- `registrations` 1—0..N `seat_offers`
- `tournaments` 1—N `games_results` · 1—N `rating_ledger`
- Member FKs on `registrations`, `games_results`, `rating_ledger`, `member_ratings` → **`memberships.id`**
- ON DELETE: membership FKs on games/rating **SET NULL**; user-owned sessions/push **CASCADE**; profiles **CASCADE**; registrations **RESTRICT** while event active (app cancels first)

### Uniques & checks (AC-2)

- Listed UNIQUE / partial UNIQUE / CHECK in entity notes
- `roles`: `UNIQUE NULLS NOT DISTINCT (user_id, role, scope_type, scope_id)`
- `invites`: CHECK used_count bounds
- `events`: CHECK (`capacity IS NULL OR registered_count <= capacity`)

### Indexes

- `auth_sessions (token_hash)`, `(user_id, client) WHERE revoked_at IS NULL`
- `registrations (event_id, status)`, `(member_id, created_at)`
- `events (status, start_at)`
- `notifications (user_id, created_at DESC)`, unread partial
- `audit_logs (entity_type, entity_id, created_at)`, `(actor_id, created_at)`
- `rating_ledger (member_id, calculated_at)`, `(calculation_run_id)`
- `games_results (tournament_id, round_no)`, `(lineage_id) WHERE is_current`
- `leads (status, status_changed_at)`
- `outbox_messages (published_at) WHERE published_at IS NULL`
- `applications (user_id, status)`, `(decided_at)`

### BR value shapes (`business_rules.value`)

| Code | JSON shape (Zod)                                     |
| ---- | ---------------------------------------------------- |
| BR01 | `{ "days": number }`                                 |
| BR02 | `{ "namedMaxUses": 1, "groupMaxUses": number }`      |
| BR03 | `{ "maxFails": number, "windowHours": number }`      |
| BR04 | `{ "maxAgeHours": number }`                          |
| BR05 | `{ "slidingDays": number }`                          |
| BR06 | `{ "absoluteHours": number, "idleMinutes": number }` |
| BR07 | `{ "ttlSeconds": number }`                           |
| BR08 | `{ "defaultCutoffHoursBeforeStart": number }`        |
| BR09 | `{ "strategy": "fifo" }`                             |
| BR10 | `{ "offerHours": number }`                           |
| BR11 | `{ "enforcePenalties": false }`                      |
| BR12 | `{ "engine": "lcc_elo", "startRating": 1200 }`       |
| BR13 | `{ "prefix": "LCC-", "pad": 4 }`                     |
| BR14 | `{ "fulfillWithinDays": 30 }`                        |
| BR15 | `{ "retainDays": 180 }`                              |
| BR16 | `{ "maxPerIpPerHour": 3, "maxPerContactPerDay": 1 }` |

### Erasure matrix (BR14 / Q16)

| Table                                                | On member erasure                                                                                 |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `users`                                              | Keep row; set `erased_at`; null `telegram_username`; **keep `telegram_id`**; status `blocked`     |
| `profiles`                                           | Hard delete row; clear display to system «Удалённый участник» via join on erased user when needed |
| `files` (avatar)                                     | `deleted_at` + S3 purge                                                                           |
| `consents`                                           | Hard delete                                                                                       |
| `auth_sessions` / `push_subscriptions` / `admin_mfa` | Revoke/delete                                                                                     |
| `notifications`                                      | Delete rows for user (payload may contain PII)                                                    |
| `applications` / `application_messages`              | Hard delete candidate PII rows for that user                                                      |
| `memberships`                                        | **Keep** (number history); display name from erased profile fallback                              |
| `member_ratings` / `rating_ledger` / `games_results` | **Keep**; UI shows «Удалённый участник» when `users.erased_at` set                                |
| `invite_redemptions`                                 | Keep ids (no PII beyond user id)                                                                  |
| `audit_logs`                                         | Keep; strip PII from future metadata; historical metadata redacted by job best-effort             |
| `roles`                                              | Delete                                                                                            |

### Retention (technical)

| Store                             | Policy                                                     |
| --------------------------------- | ---------------------------------------------------------- |
| `telegram_updates`                | delete older than 30 days                                  |
| `idempotency_keys`                | delete older than 7 days                                   |
| `outbox_messages` published       | delete older than 14 days                                  |
| `auth_sessions` revoked/expired   | delete older than 30 days                                  |
| `notifications`                   | delete older than 180 days                                 |
| `files` with `deleted_at`         | S3 purge within 7 days                                     |
| rejected/withdrawn `applications` | retain 90 days after `decided_at` then delete (Q02 window) |
| `leads`                           | BR15                                                       |

### Value sourcing

| Value            | Source                    |
| ---------------- | ------------------------- |
| Enums / entities | This spec                 |
| BR defaults      | ТЗ §4 / Q22               |
| Start rating     | Q04 → 1200                |
| Number format    | Q13                       |
| Organizer scope  | Q11                       |
| Erasure          | Q16 / BR14 + matrix       |
| Capacity locking | This Decision             |
| MFA columns      | Q09; flows → features 5/7 |

## Build plan

1. [x] Drizzle + drizzle-kit in `@lcc/server`; `src/db/schema/*` by owner module; UUID v7 helper. AC-1, AC-6.
2. [x] pg enums from Enums table. AC-3.
3. [x] All tables, FKs, uniques (NULLS NOT DISTINCT via dual partial indexes on roles), checks, indexes, `membership_number_seq`. AC-1, AC-2, AC-4.
4. [x] Seed `business_rules` BR01–BR16 with shapes above. AC-7.
5. [x] Generate SQL; apply on compose Postgres; document commands; no down migration — note restore policy. AC-8.
6. [x] Tests: schema constraints, UUID, membership numbers, BR seeds, live table/seed check. AC-2, AC-4, AC-5 (runtime erasure job later).
7. [x] Shared db pool for health indicator (0001 follow-up).

## Consequences

- Срезы не добавляют сущности §13 без `/architect`.
- Rating cache ownership prevents membership module from writing Elo.
- Keeping `telegram_id` after erasure enables reapply rules without orphaning the identity.
- Forward-only migrations match drizzle-kit reality; ops rely on WAL-G (feature 27).

## Follow-up

- Feature 5: RBAC + MFA verify UX.
- Feature 21: exact tiebreak codes and Swiss pairing tables if needed.
- Feature 22: `formula_version` constants and sample vectors.
- Patch 0001 text BR01–BR14 → BR01–BR16 where stale.
- Q01 operator copy only.

## Rationale

Reasoning and options: see [rationale.md](./rationale.md).
