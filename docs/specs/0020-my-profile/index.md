# 0020. Мой профиль и приватность (S15)

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Член редактирует свой профиль: имя, о себе, профессия, внешний рейтинг, аватар (через `files` kind=avatar), флаги видимости (Q03), язык и prefs уведомлений, скрытие баннера PWA. Запрос на удаление данных уже есть (`erasure-request`); в UI — кнопка по Q16. LCC Rating на экране — заглушка до фичи 23. Без даты рождения, пола и рефералки.

## Requirements

**User stories**:

- Как член, я правлю только свой профиль и фото.
- Как член, я управляю, что видно в каталоге (Telegram скрыт по умолчанию; профессия по умолчанию только админам).
- Как член, я могу запросить удаление данных и скрыть баннер установки PWA.

**Acceptance criteria**:

- **AC-1**: `GET /v1/me/profile` (member): displayName, about, profession, specialization, externalRating(+url), avatarFileId(+content URL), visibilityFlags, language, notificationPrefs, membershipNumber/status/honorary, `rating: null` stub.
- **AC-2**: `PATCH /v1/me/profile` own fields only (trimmed lengths Assumed: name≤120, about≤2000, profession/spec≤120, external≤120). Policy member + owner.
- **AC-3**: `PATCH /v1/me/settings` `{ language?, visibilityFlags?, notificationPrefs?, pwaBannerDismissed? }`. Defaults visibility: `telegram=false`, `profession=false`, `about=false`, `showInCatalog=true`. Prefs merge with existing `eventReminders`.
- **AC-4**: `POST /v1/me/avatar` uploads kind=avatar via files (member); sets `avatar_file_id`; replaces previous (soft-delete old). `DELETE /v1/me/avatar` clears id + soft-delete file. Content readable by owner (and later catalog).
- **AC-5**: Erasure: existing `POST /v1/me/erasure-request` exposed in S15 UI; status shown if open. No hard-delete (feature 26).
- **AC-6**: Web S15 ProfileScreen from bottom nav; edit form; visibility toggles; prefs; PWA banner dismiss; privacy/support links stubs; no DOB/gender/referral. i18n; domain tests for visibility defaults; typecheck/depcruise green.

## Decision

**Chosen option**: Expand `profiles` module with ProfileService; enable avatar in `files` with `files.uploadAvatar` policy; keep erasure controller as-is. Catalog filtering deferred to feature 18 (flags stored now).

**Implementation skills**: `nestjs-feature` · `tdd`

## Feature design

### Visibility flags (Q03)

| Flag            | Default | Meaning                                                  |
| --------------- | ------- | -------------------------------------------------------- |
| `telegram`      | false   | show Telegram handle to members                          |
| `about`         | false   | show about in catalog                                    |
| `profession`    | false   | show profession/specialization to members (admin always) |
| `showInCatalog` | true    | appear in catalog at all                                 |

### API

| Endpoint                      | Auth                                    |
| ----------------------------- | --------------------------------------- |
| GET/PATCH `/v1/me/profile`    | membership.readHome / profiles.writeOwn |
| PATCH `/v1/me/settings`       | membership.readHome                     |
| POST/DELETE `/v1/me/avatar`   | files.uploadAvatar                      |
| POST `/v1/me/erasure-request` | existing                                |

### Critical tests

| Scenario                        | AC   |
| ------------------------------- | ---- |
| Default visibility flags        | AC-3 |
| Avatar replace soft-deletes old | AC-4 |

## Build plan

1. [x] Contracts + ProfileService + settings/visibility + files avatar → **AC-1**–**AC-4**
2. [x] HTTP controllers + policy → **AC-1**–**AC-5**
3. [x] Web S15 + i18n + tests → **AC-6**

## Consequences

**Positive**: S15 editable; Q03 flags ready for catalog 18.

**Negative / tradeoffs**: Rating stub; Telegram username from users table Assumed not shown until catalog; push prefs UI stub until 30.

## Follow-up

- [ ] Feature 18 catalog applies flags
- [ ] Feature 23 real LCC Rating on profile
- [ ] Feature 26 erasure hard-delete

## Rationale

See [rationale.md](./rationale.md).
