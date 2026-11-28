# 0030. Аудит, настройки и экспорт (A11 / A04 export)

**Date**: 2026-11-28
**Status**: Accepted

## Summary

Суперадминистратор получает рабочий экран A11: неизменяемый журнал аудита с фильтрами, назначение и снятие глобальных ролей `admin`/`superadmin`, просмотр и правка значений BR (сроки хранения), очередь запросов на удаление данных с реальным исполнением по Q16/BR14, и выгрузку членов в CSV по Q20 (кнопка на A04). Реальные бэкапы БД остаются в фиче 27: здесь только текст политики хранения.

## Requirements

**User stories**:

- Как суперадминистратор, я фильтрую журнал критических действий без возможности править или удалять записи.
- Как суперадминистратор, я назначаю и снимаю роли администраторов, и это пишется в аудит.
- Как суперадминистратор, я вижу и меняю значения BR (включая BR14), и они применяются без перезапуска.
- Как суперадминистратор, я выгружаю CSV членов с полями Q20; каждый экспорт в аудите.
- Как суперадминистратор, я исполняю запрос на удаление данных: ПДн профиля и фото уходят, партии и рейтинг остаются обезличенными («Удалённый участник»).

**Acceptance criteria**:

- **AC-1 (Audit read)**: `GET /v1/admin/audit` append-only read. `Cache-Control: no-store` on this and every other endpoint this spec adds/touches. Filters: `actorId`, `action` (exact), `entityType`, `entityId`; invalid `limit` → 422 (allowed 1…100, default 50). Cursor is opaque compound `(createdAt, id)` with order `createdAt DESC, id DESC` (no skip/dup on ties). Response items: `id, actorId, action, entityType, entityId, reason, createdAt, metadata` (no actor displayName join in MVP; UI filters by UUID / action select from `AuditActions`). Only `superadmin` (`MatrixPolicy.auditRead`). No PATCH/DELETE. `AUDIT_READ` metadata: `{ limit, count }` only (no filter values). Each page (including cursor pages) writes one `AUDIT_READ`. Admin UI A11 tab «Журнал» with filters + load more; i18n.
- **AC-2 (Admin roles)**: `GET /v1/admin/roles` → `{ items: [{ id, userId, displayName, role, grantedAt, grantedBy, grantedByDisplayName }] }` where names come from profiles public read (empty string if no profile). Lists only global `admin`|`superadmin`. `POST /v1/admin/roles` body `{ userId, role }` → existing grant **200** idempotent (no second audit); new grant **201** + `ROLE_ASSIGN` same txn. `DELETE /v1/admin/roles/:roleId` → 404 unless row is global `admin`|`superadmin` (A06 organizer grants untouchable here); 409 `last_superadmin` if deleting the last global superadmin row (count under `SELECT … FOR UPDATE` on all global superadmin rows in the txn). After successful revoke, `SessionService.revokeAll(userId)` (self-revoke included when another superadmin remains). UI Roles tab: pick target from `GET /v1/admin/members` (paste UUID also ok). New grantee uses existing MFA enroll (0007). Rows are independent; principal unions them; last-superadmin counts only `role=superadmin` global.
- **AC-3 (Settings / retention)**: `GET` and `PATCH /v1/admin/settings/business-rules[/:code]` both gated by `settingsWrite` (superadmin only). GET returns `{ items: [{ code, value, updatedAt, updatedBy }] }`; labels/help text from `packages/i18n` by code (BR14/BR15 «Хранение» block). PATCH: full JSON replace validated by `brValueSchemas[code]` in `settings/domain/business-rules.schema.ts` (schemas already exist; keep `.positive()` / int bounds → 422); set `updatedBy=actor`, `updatedAt=now`; return `{ code, value, updatedAt }`; audit `SETTINGS_UPDATE` same txn with `{ code, oldValue, newValue }` even on no-op. `SettingsService.getBusinessRule` **reads DB every call** (no process cache) so api/worker see PATCH immediately. Erasure request `dueAt` = `now + BR14.fulfillWithinDays` from settings (no hardcoded 30); missing BR14 → config error (no code fallback); already-open requests keep their `dueAt`. UI «Настройки»: BR list/edit; «Резервное копирование» read-only note pointing to feature 27 (no fake last-backup field).
- **AC-4 (Member CSV export, Q20)**: Orchestrated in **`admin` facade** (`AdminMembersExportService`) to avoid module cycles. `POST /v1/admin/members/export` (superadmin `admin.export`). Builds **buffered** CSV in memory (club scale), then responds. Headers: `Cache-Control: no-store`, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="members-export.csv"`. UTF-8 BOM for Excel. Columns exactly (header row): `membershipNumber,displayName,status,joinedAt,statusChangedAt,eventsAttendedCount,lccRating`. Sources:
  - rows from `MembershipService.listAllForExport()` ordered by `number` ASC (all statuses);
  - `joinedAt` = `memberships.start_date` as `YYYY-MM-DD`;
  - `statusChangedAt` = new column `memberships.status_changed_at` (timestamptz, NOT NULL); migration backfills `created_at`; suspend/terminate/restore/grant paths update it; never-changed after backfill equals join time;
  - `displayName` via profiles public bulk read by `userId` (LEFT); empty if missing; erased members show `Удалённый участник`;
  - `eventsAttendedCount` via `EventsService.countAttendedByMemberIds(memberIds)` (registrations status `attended`, key = membership id);
  - `lccRating` via `RatingService.listCurrentByMemberIds(memberIds)` → `member_ratings.lcc_rating`; empty cell if no row; provisional 1200 exported as `1200` when row exists.
    No contacts/profession/telegram. CSV hardening: RFC 4180 quoting; cells starting with `=`, `+`, `-`, `@` prefixed with `'`. Audit `MEMBER_EXPORT` before response: `entityType: "members_export"`, `entityId: null`, metadata `{ rowCount }` only. Zero members → header-only CSV + `rowCount: 0`. Button on A04; visible only for superadmin (session role). Existing admin throttle; no stricter bucket in this slice.
- **AC-5 (Erasure fulfill, Q16/BR14)**: Admin erasure routes use new matrix policy `erasure.fulfill` = **superadmin only** (replace stub `membershipSuspend`). Non-admin client → **403** (not empty list / not 404). List default filter `status ∈ {requested, in_progress}`; items include `id, userId, displayName, membershipNumber?, status, requestedAt, dueAt, rejectReason` (names via profiles/membership public reads). PATCH body: `status` ∈ `in_progress|done|rejected`; `rejectReason` **required** when `rejected` (422 otherwise), forbidden otherwise. Transitions: `requested → in_progress|rejected|done`; `in_progress → done|rejected`; terminal `done|rejected` → 409 via conditional `UPDATE … WHERE status IN (…)`.
  On **`done`** (compliance path):
  1. **Refuse** with 409 `erasure_has_admin_role` if target has any global `admin`/`superadmin` grant (must revoke roles first on A11). Organizer event grants: revoke all for user in same fulfill txn (Assumed).
  2. **One DB txn**: anonymize profile columns (`display_name='Удалённый участник'`, `avatar_file_id=null`, `about/profession/specialization/external_rating/external_rating_url=null`, `visibility_flags={ showInCatalog: false }`, `notification_prefs={}` , `language` unchanged); call required port `MembershipErasurePort.terminateForErasure({ userId, actorId, tx })` (no-op if no/already-terminated membership; reason `erasure`; writes membership status + audit + outbox `membership.terminated` with `payload.skipMemberNotify: true` so bot does not message the erased user; still cancels upcoming regs / chat kick as terminate does); set erasure `done` + `ERASURE_STATUS` audit; **do not delete** membership/user/ledger/game rows.
  3. **After commit** (idempotent): `FilesService.softDelete(previousAvatarId, userId)` if avatar existed (failure → log, leave request `done`, follow-up purge); `SignInService.signOutEverywhere(userId)` (same as current stub; failure → log + retryable ops note, status stays `done` because PII already cleared).
     Explicitly **out of this slice** (Follow-up): clearing `users` telegram username/name, applications, consents rows, inbox, push subscriptions hard purge, physical object storage purge beyond soft-delete. Audit rows stay forever (ids only, no names required in metadata).
     `in_progress`: sessions revoke only (existing). `rejected`: status + reason, no anonymize.
- **AC-6 (Admin shell)**: A11 page tabs Journal | Roles | Settings | Erasure; nav «Аудит»/«Настройки» live. Nav items and A04 export button shown only when session principal has global `superadmin` (from existing admin session probe). Direct URL as non-superadmin → API 403 + i18n error page. Contracts Zod for JSON endpoints; CSV documented in OpenAPI as `text/csv` response (or binary string schema note). Existing admin cookie `SameSite=Strict` covers CSRF for these POSTs (same-origin admin SPA). i18n; typecheck; depcruise green.

## Decision

**Chosen option**: Extend `audit` / `settings` / `access` / `profiles` / `membership` / `events` / `rating` with admin HTTP/facade in `admin` for export (and settings HTTP if needed to avoid `settings → access`). Tracer Bullet per AC cluster.

**Assumed** (cross-check closed):

- `status_changed_at` column + backfill (one migration, not a new table).
- Export facade lives in `admin` (breaks `membership ↔ rating/events` cycles).
- `MembershipErasurePort` required at runtime (fail fulfill if unbound).
- Erasure of users who still hold global admin roles is refused.
- Q20 «число мероприятий» = count `attended` only (not `registered`/`no_show`).
- Soft-delete avatar is enough for MVP; hard storage purge in follow-up.
- `skipMemberNotify` on terminate outbox for erasure.

**Implementation skills**: `nestjs-feature` · `nestjs-auth` · `nestjs-data` · `tdd`

## Rationale

Обоснование и варианты: см. [rationale.md](./rationale.md).

## Feature design

### Data model sketch

| Change                                                       | Detail                                                                        |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `memberships.status_changed_at`                              | `timestamptz NOT NULL`; backfill `created_at`; maintain on status transitions |
| `audit_logs`                                                 | unchanged append-only                                                         |
| `roles` / `business_rules` / `erasure_requests` / `profiles` | reuse                                                                         |
| Audit actions                                                | add `SETTINGS_UPDATE`, `MEMBER_EXPORT`                                        |

### State transitions

Erasure: `requested` → `in_progress` \| `rejected` \| `done`; `in_progress` → `done` \| `rejected`; `done`/`rejected` terminal.

### API surface

| Endpoint                                  | Method | Key inputs             | Key outputs       | Auth                       | Key errors               |
| ----------------------------------------- | ------ | ---------------------- | ----------------- | -------------------------- | ------------------------ |
| `/v1/admin/audit`                         | GET    | filters, cursor, limit | items, nextCursor | superadmin auditRead       | 401/403/422              |
| `/v1/admin/roles`                         | GET    | —                      | items (+ names)   | superadmin assignRoles     | 401/403                  |
| `/v1/admin/roles`                         | POST   | userId, role           | grant             | superadmin                 | 404 user; 200/201        |
| `/v1/admin/roles/:roleId`                 | DELETE | —                      | `{ ok: true }`    | superadmin                 | 404, 409 last_superadmin |
| `/v1/admin/settings/business-rules`       | GET    | —                      | items             | superadmin settingsWrite   | 401/403                  |
| `/v1/admin/settings/business-rules/:code` | PATCH  | value (full)           | item              | superadmin settingsWrite   | 404, 422                 |
| `/v1/admin/members/export`                | POST   | —                      | CSV body          | superadmin export          | 401/403                  |
| `/v1/admin/erasure-requests`              | GET    | status?                | items (+ names)   | superadmin erasure.fulfill | 401/403                  |
| `/v1/admin/erasure-requests/:id`          | PATCH  | status, rejectReason?  | item              | superadmin erasure.fulfill | 404, 409, 422            |

### Value sourcing

| Action                  | Value         | Source                                                       |
| ----------------------- | ------------- | ------------------------------------------------------------ |
| Audit list              | row fields    | `audit_logs`                                                 |
| Role names              | displayName   | `profiles` public bulk by userId                             |
| BR GET/PATCH            | value         | `business_rules` + `brValueSchemas`                          |
| Erasure dueAt           | Date          | `settings.getBusinessRule('BR14').fulfillWithinDays`         |
| CSV membershipNumber    | string        | `memberships.number`                                         |
| CSV displayName         | string        | profiles bulk / empty / anonymized literal                   |
| CSV status              | enum          | `memberships.status`                                         |
| CSV joinedAt            | date          | `memberships.start_date`                                     |
| CSV statusChangedAt     | ISO           | `memberships.status_changed_at`                              |
| CSV eventsAttendedCount | int           | `EventsService.countAttendedByMemberIds`                     |
| CSV lccRating           | number\|empty | `RatingService.listCurrentByMemberIds`                       |
| Export orchestration    | CSV           | `admin` facade aggregating membership/profiles/events/rating |
| Erasure anonymize       | columns       | `profiles` fulfill service                                   |
| Erasure terminate       | membership    | `MembershipErasurePort` provided by membership module        |
| Avatar delete           | soft          | `FilesService.softDelete` after commit                       |
| Sessions                | revoke        | `SignInService.signOutEverywhere` after commit               |

### Module edges (patch 0001)

| Edge                                                     | Why                                                                                           |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `admin` += `profiles`, `rating`, `events`, `audit`       | export facade + optional settings/roles HTTP                                                  |
| `profiles` += `settings`                                 | BR14 on request; fulfill reads settings only if needed                                        |
| `profiles` uses `MEMBERSHIP_ERASURE_PORT`                | terminate without `profiles → membership` hard import                                         |
| `membership` provides port + updates `status_changed_at` | export list helper; erase terminate                                                           |
| `events` += public `countAttendedByMemberIds`            | CSV                                                                                           |
| `rating` += public `listCurrentByMemberIds`              | CSV                                                                                           |
| `access`                                                 | global role assign/revoke + `erasure.fulfill` policy                                          |
| `settings`                                               | `listAll` / `patch` application API; HTTP preferably via `admin` to avoid `settings → access` |
| `audit`                                                  | contracts; keep list controller                                                               |

### Key invariants

- Audit logs never updated or deleted (including after erasure).
- Only superadmin: audit, roles, settings, export, erasure fulfill.
- Export columns locked to Q20; no contacts.
- Erasure never deletes membership/user/ledger/game rows; memberships rows never hard-deleted.
- Cannot remove the last superadmin (`FOR UPDATE` count).
- BR values only via `settings` (DB read each get).
- Export and settings HTTP do not create `membership → rating/events` cycles.

### Security model

- `__Host-lcc_admin` + MFA; `client===admin`.
- Matrix: existing superadmin policies + new `erasure.fulfill`.
- `no-store` on all touched admin responses.
- CSV/audit metadata: no phone/telegram/email.
- Nav/buttons gated by superadmin on client; server enforces.

### Configuration required

- No new env vars.
- BR14 seed already `{ fulfillWithinDays: 30 }`.

### Failure & edge cases

- Empty audit / zero members export → 200 with empty items / header-only CSV.
- Concurrent last-superadmin revoke → one 409 via row locks.
- Erasure `done` twice → 409.
- Erasure target is admin → 409 until roles revoked.
- Settings unknown code → 404; schema fail → 422.
- Avatar/session post-commit failure → logged; status already `done`.
- Port unbound → fulfill fails closed (5xx), not silent skip.

### Critical tests

| Scenario                                                                                        | AC       |
| ----------------------------------------------------------------------------------------------- | -------- |
| Non-superadmin GET audit / export / erasure → 403                                               | AC-1,4,5 |
| Audit cursor ties do not skip/dup                                                               | AC-1     |
| Assign idempotent 200; last superadmin DELETE 409 under concurrency                             | AC-2     |
| PATCH BR14; new erasure uses new days; open request keeps old dueAt                             | AC-3     |
| CSV columns/order/injection; audit MEMBER_EXPORT rowCount                                       | AC-4     |
| Erasure done anonymizes columns, terminates via port, skips member notify, refuses admin target | AC-5     |
| reject without reason → 422; reject does not anonymize                                          | AC-5     |
| depcruise: no membership↔rating/events cycle from export                                        | AC-4,6   |

Test signal: `configured`.

## Build plan

Approach: **Tracer Bullet**.

1. Contracts + audit actions + `erasure.fulfill` + migration `status_changed_at` + 0001 map patch → AC-1…6
2. Audit list harden (cursor, Cache-Control, contracts) + A11 Journal → AC-1, AC-6
3. Global roles API/UI + last-superadmin lock + session revoke on DELETE → AC-2, AC-6
4. Settings list/PATCH (admin HTTP) + BR14 wire + Settings tab → AC-3, AC-6
5. Admin export facade + events/rating bulk helpers + A04 button → AC-4
6. Erasure fulfill (anonymize + port + post-commit files/sessions) + Erasure tab + tests → AC-5
7. i18n, OpenAPI, typecheck, depcruise → AC-6

## Consequences

- Superadmin can run compliance surfaces without raw DB access.
- Feature 27 still owns real backups/monitoring.
- Erasure anonymization is irreversible by design; residual telegram link on `users` deferred.

## Follow-up

- Clear `users` telegram username/name; hard-delete considerations (legal).
- Purge applications/consents/inbox/push/object storage beyond soft-delete.
- Backup status widget when feature 27 lands.
- English anonymized label when locale ships.
- Optional sampling of `AUDIT_READ` if volume hurts.

## Related specs

- [0004](../0004-access-rbac-privacy/index.md)
- [0007](../0007-admin-auth-shell/index.md)
- [0020](../0020-my-profile/index.md)
- [0023](../0023-membership-suspend/index.md)
- [0028](../0028-admin-dashboard/index.md)
