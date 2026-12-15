# 0013. Площадки и фото

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Справочник площадок в админке и общий модуль `files` для обложек (и позже аватаров). Картинки идут в S3 совместимое хранилище в РФ (локально MinIO), при загрузке сжимаются и очищаются от EXIF. Адрес площадки виден только членам. Подписанные ссылки только для авторизованных.

## Requirements

**User stories**:

- Как администратор, я создаю и архивирую площадки с названием, адресом, ссылкой на карту и обложкой.
- Как администратор, я загружаю фото площадки до 5 МБ (JPEG/PNG/WebP) и получаю сжатый файл без EXIF.
- Как член, я вижу название и адрес площадки в контексте мероприятий (фича 12); не член адреса не видит.
- Как система, я отдаю файлы только по короткоживущей подписанной ссылке.

**Acceptance criteria**:

- **AC-1**: `files` sole writer of `files` table and sole object storage client. `POST /v1/files` (auth) accepts `kind=venue` with JSON `{ mime, contentBase64 }` (Assumed: base64 body because API runs on `@nestjs/platform-node` without multer; multipart can replace later). Limits: ≤10 MiB decoded (was 5; phone photos), MIME `image/jpeg|image/png|image/webp`. API JSON body parser and Caddy `request_body` must allow ~15 MB (base64 overhead). Rejects with `file_invalid`. Sync `sharp` strip EXIF + resize max edge 1600 → WebP; store final object. Avatar kind reserved for feature 17.
- **AC-2**: `GET /v1/files/:id/url` returns `{ url, expiresAt }` signed GET (TTL Assumed 10 minutes) only if caller may read that file (venue cover: member or admin; own avatar later). Soft-deleted (`deleted_at`) → 404. `DELETE /v1/admin/files/:id` (admin) sets `deleted_at` + audit; worker purges S3 within Assumed 7 days (BR/NFR from 0002).
- **AC-3**: Admin venues CRUD: `POST/GET/PATCH /v1/admin/venues`, `POST /v1/admin/venues/:id/archive`. Fields: name, address, mapUrl?, coverFileId?. Archive sets `archived_at`. List excludes archived by default (`?includeArchived=1` for admin). Policy `venues.manage` = admin|superadmin.
- **AC-4**: `GET /v1/venues` (members): active venues `{ id, name, address, mapUrl, coverUrl? }` for event forms later; non-member → 403. Address never on public site.
- **AC-5**: Cover must reference `files.kind=venue` owned/uploaded by admin flow; orphan file without venue allowed until attached. Audit: `VENUE_CREATE|UPDATE|ARCHIVE`, `FILE_UPLOAD|DELETE`.
- **AC-6**: Env S3_* wired; local Docker MinIO in compose; without S3 in unit tests use in-memory/fake adapter. `pnpm depcruise` map: `venues` → `access`, `files`, `audit`; `files` → `access`, `audit`.
- **AC-7**: Admin UI A06-adjacent venues page (list/create/edit/archive + cover upload). i18n strings. Tests: domain mime/size; upload reject; signed url authz; venue archive; typecheck green.

## Decision

**Chosen option**: Multipart upload through API → S3 (MinIO local) + sharp process (worker/`file.process`, sync fallback local) + short signed GET URLs; venues module owns CRUD and calls files public API for covers.

**Implementation skills**: `nestjs-feature` · `nestjs-data` · `nestjs-testing` · `tdd`

## Feature design

### Data model

Existing `venues` and `files` tables (0002). No migration unless missing columns.

### Storage layout

| Key pattern            | Meaning                   |
| ---------------------- | ------------------------- |
| `incoming/{fileId}`    | raw upload before process |
| `venue/{fileId}.webp`  | processed venue cover     |
| `avatar/{fileId}.webp` | reserved feature 17       |

### API

| Endpoint                            | Auth                     | Notes                                     |
| ----------------------------------- | ------------------------ | ----------------------------------------- |
| `POST /v1/files`                    | session + policy by kind | multipart field `file`, query/body `kind` |
| `GET /v1/files/:id/url`             | session + canReadFile    | signed URL                                |
| `DELETE /v1/admin/files/:id`        | venues.manage / admin    | soft delete                               |
| `GET/POST /v1/admin/venues`         | venues.manage            |                                           |
| `GET/PATCH /v1/admin/venues/:id`    | venues.manage            |                                           |
| `POST /v1/admin/venues/:id/archive` | venues.manage            |                                           |
| `GET /v1/venues`                    | member                   | active list with address                  |

### Policies

| Id                  | Who                                         |
| ------------------- | ------------------------------------------- |
| `venues.manage`     | admin, superadmin                           |
| `venues.read`       | member, admin                               |
| `files.uploadVenue` | admin, superadmin                           |
| `files.read`        | member/admin per ownership rules in service |

### Env

| Var                               | Notes                                  |
| --------------------------------- | -------------------------------------- |
| `S3_ENDPOINT`                     | e.g. `http://localhost:9000`           |
| `S3_REGION`                       | `ru-central1` or `us-east-1` for MinIO |
| `S3_BUCKET_FILES`                 | bucket name                            |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` |                                        |
| `S3_FORCE_PATH_STYLE`             | `true` for MinIO                       |
| `FILES_SIGNED_URL_TTL_SEC`        | default 600                            |

### Value sourcing

| Action             | Value                | Source              |
| ------------------ | -------------------- | ------------------- |
| max size / mime    | 5 MiB, jpeg/png/webp | Q26 decided default |
| cover dimensions   | max 1600 edge        | Assumed             |
| signed TTL         | 600s                 | Assumed env         |
| address visibility | member+              | TZ + AC-4           |

### Critical test scenarios

| Scenario                               | AC   |
| -------------------------------------- | ---- |
| Upload png → processed webp row        | AC-1 |
| Upload 6 MiB → 400                     | AC-1 |
| Non-member GET /venues → 403           | AC-4 |
| Member GET /venues sees address        | AC-4 |
| Soft-deleted file URL → 404            | AC-2 |
| Archive venue hidden from default list | AC-3 |

## Build plan

1. [x] Env + S3/local FS adapter (MinIO optional via S3_* env) → **AC-6**
2. [x] `files` domain validation + service upload/process/sign/delete + HTTP + policies → **AC-1**, **AC-2**, **AC-5**
3. [x] `venues` store/service/admin+member HTTP + wire coverFileId → **AC-3**, **AC-4**, **AC-5**
4. [x] Admin venues UI + i18n + contracts + tests + depcruise → **AC-6**, **AC-7**

## Consequences

**Positive**: Event creation (feature 12) can pick a venue; avatar upload reuses `files`.

**Negative / tradeoffs**: Local needs MinIO or fake; sharp adds native dependency; sync process path on local only.

**Neutral**: Avatar kind accepted in schema but UI deferred to 17.

## Follow-up

- [ ] Feature 12: pick venue on event create; show cover on S08/S09.
- [ ] Feature 17: avatar upload via same `files` API.
- [ ] Production S3 credentials from customer provider (Q17).

## Rationale

See [rationale.md](./rationale.md).
