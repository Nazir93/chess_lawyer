# 0009. Заявка кандидата и решение

**Date**: 2026-11-27
**Status**: In Progress

## Summary

S04, S05 и A03: после погашения приглашения посетитель открывает черновик заявки, заполняет поля из ТЗ (без лишних ПДн), принимает согласия с версией и отправляет. Администратор фильтрует, запрашивает уточнение, одобряет или отклоняет с обязательным основанием. Кандидат видит статус и сообщения администрации, но не внутренние оценки. Одобрение меняет только статус заявки; членский номер и доступ члена остаются фиче 10. Закрыт Q02 (один администратор, cooldown 90 дней, новое приглашение для повтора).

## Requirements

**User stories**:

- Как посетитель с погашенным приглашением, я открываю черновик заявки и становлюсь кандидатом.
- Как кандидат, я сохраняю черновик, отправляю заявку, при уточнении правлю поля формы и снова отправляю, могу отозвать до решения.
- Как администратор, я вижу список заявок, карточку, пишу сообщение с запросом уточнения и выношу решение с основанием.
- Как кандидат, я вижу статус и сообщения администрации на S05, без внутренних оценок.

**Acceptance criteria**:

- **AC-1**: `POST /v1/applications` (app session) создаёт `draft` только если: principal `visitor`; есть **unused** redemption (см. Feature design); нет открытой заявки; нет терминальной `approved` без membership. `inviteId` из выбранного unused redemption. После create principal = `candidate`. Ошибки: `application_invite_required`, `application_forbidden` (cooldown / blocked base), `application_already_open` (409).
- **AC-2**: `GET /v1/applications/me` — владелец своей **latest** заявки (любой статус). `PATCH /v1/applications/me` — partial merge `candidateData` только в `draft|needs_info` + `applications.writeOwn`. Поля и лимиты в Feature design. Обязательность полей проверяется на **submit**, не на каждом PATCH. Лишних ПДн нет.
- **AC-3**: `POST /v1/applications/me/submit` → `submitted` из `draft|needs_info`. Перед вызовом клиент пишет согласия через `POST /v1/me/consents` (profiles). Submit проверяет активные (`revokedAt is null`) `privacy_policy` и `membership_consent` на **текущих** версиях из `privacy_documents` через публичный API `profiles` (`hasCurrentConsents(userId)`). Иначе `consent_required`. Неполный `candidateData` → `application_incomplete`. Ставятся `submittedAt`, аудит `APPLICATION_SUBMIT`.
- **AC-4**: Переходы: `draft` → `submitted` ⇄ `needs_info` → `approved` | `rejected`; из `draft|submitted|needs_info` кандидат `withdraw` → `withdrawn`. Approve/reject **только** из `submitted|needs_info` (не из `draft`). Иное → `application_invalid_transition`. Мутации статуса: `UPDATE … WHERE status IN (allowed) RETURNING`; 0 строк → тот же код (гонки admin↔admin и withdraw↔approve). Решение на строке окончательное.
- **AC-5**: Admin list/detail/needs_info/approve/reject. `reason` **обязателен** и для approve, и для reject (аудит + показ кандидату). `message` обязателен для needs_info. Self-review запрещён (`reviewerId === application.userId` → `application_self_review`). Права `applications.review`.
- **AC-6**: `GET /me` отдаёт DTO из Feature design (статус, `decisionReason`, messages). S05: статусы `submitted`, `needs_info`, `approved`, `rejected` (+ `withdrawn` отдельным экраном/бейджем). `draft` остаётся на S04. Внутренних оценок нет.
- **AC-7**: Q02 cooldown после `rejected` → `restricted_visitor` на `reapplyCooldownDays` (settings, 90). После cooldown = `visitor`, но create только с **unused** redemption. После `withdrawn` cooldown нет, но unused redemption тоже обязателен (старый `inviteId` уже занят заявкой). `approved` без membership: principal остаётся `candidate` (правка `principal.ts` в этой фиче); create запрещён.
- **AC-8**: Approve не пишет `memberships`. Outbox в той же txn: типы и payload в Feature design; доставка — фича 11.
- **AC-9**: UI S04/S05 + A03 (телефон), i18n, аудит коды ниже, тесты domain + live HTTP, typecheck/depcruise green. Redemption читается **только** через публичный API модуля `invites` (`findUnusedRedemptionForUser`), не прямым SELECT из applications.

## Decision

**Chosen option**: Thin applications module on existing tables; create gated by unused redemption + visitor; principal keeps `approved` without membership as `candidate`; review is status only; consents via profiles; one way admin messages; outbox for feature 11.

**Implementation skills**: `tdd` · `nestjs-feature` · `nestjs-data` · `nestjs-testing` · `telegram-miniapps`

## Feature design

### Data model (existing tables, no migration Assumed)

| Table                            | Use                                                           |
| -------------------------------- | ------------------------------------------------------------- |
| `applications`                   | as in 0002                                                    |
| `application_messages`           | admin authored only in this feature; all visible to candidate |
| `consents` / `privacy_documents` | via profiles public API                                       |
| `invite_redemptions`             | via invites public API                                        |
| `outbox_messages`                | insert on status change                                       |

**Latest application** (principal loader + `GET /me`): `ORDER BY updated_at DESC, id DESC` LIMIT 1 for `user_id`.

**Unused redemption**: redemption of `userId` whose `invite_id` is **not** referenced by any `applications.invite_id` for that user. Pick: `ORDER BY redeemed_at DESC, id DESC` LIMIT 1 among unused. If none → `application_invite_required` (covers «нет redemption» и «все уже привязаны»).

`candidateData` (Zod):

| Field                  | Rule                                                       |
| ---------------------- | ---------------------------------------------------------- |
| `fullName`             | string trim, 1..120, required on submit                    |
| `professionalCategory` | string trim, 1..80, required on submit (free text Assumed) |
| `organization`         | string trim, 0..120, optional                              |
| `about`                | string trim, 1..2000, required on submit                   |
| `contact`              | string trim, 1..120, required on submit (free text)        |
| message / reason       | string trim, 1..2000                                       |

### Principal (this feature touches `access`)

Extend resolve order after membership checks:

1. Open app (`draft|submitted|needs_info`) → `candidate`
2. Latest app `approved` and no membership → `candidate` (until feature 10)
3. Latest `rejected` in cooldown → `restricted_visitor`
4. Else visitor / member / …

`MatrixPolicy.canOpenApplication(principal)`: `base === "visitor"` only (not restricted, not candidate). Create service still checks unused redemption + no open + no hanging approved.

### State transitions

```
draft ──submit──► submitted ◄──submit── needs_info
                      │                    ▲
                      └──needs_info────────┘
                      │
                      ├──approve──► approved   (from submitted|needs_info only)
                      ├──reject───► rejected
draft|submitted|needs_info ──withdraw──► withdrawn
```

### API

| Endpoint                            | Auth                              | Notes                                      |
| ----------------------------------- | --------------------------------- | ------------------------------------------ |
| `POST /v1/applications`             | app + canOpen + unused redemption | 201 draft                                  |
| `GET /v1/applications/me`           | app + owns latest                 | S04/S05 read                               |
| `PATCH /v1/applications/me`         | writeOwn + draft\|needs_info      | partial                                    |
| `POST /v1/applications/me/submit`   | writeOwn                          | consents + completeness                    |
| `POST /v1/applications/me/withdraw` | writeOwn + open                   |                                            |
| `GET /v1/admin/applications`        | review                            | default exclude `draft`; `status?`; cursor |
| `GET /v1/admin/applications/:id`    | review                            | detail                                     |
| `POST .../needs-info`               | review                            | `{ message }`                              |
| `POST .../approve`                  | review                            | `{ reason }` required                      |
| `POST .../reject`                   | review                            | `{ reason }` required                      |

**List pagination**: cursor opaque (`submittedAt|createdAt` + `id`), `limit` default 20 max 50. Sort admin list: `submitted_at DESC NULLS LAST, id DESC`.

**DTO `GET /me` / admin detail**:

```ts
{
  id, status, candidateData, decisionReason: string | null,
  submittedAt, decidedAt, createdAt, updatedAt,
  messages: Array<{ id, body, createdAt, authorRole: "admin" }>
  // authorId NOT exposed to candidate; admin detail MAY include authorId
}
```

Admin list item: `id, status, fullName` (from candidateData), `submittedAt`, `updatedAt` (no about/contact in list).

**Client consent order**: load current versions (profiles/content) → user ticks → `POST /v1/me/consents` ×2 → `POST .../submit`.

**Candidate «ответ на уточнение»**: PATCH полей формы (особенно `about`) + submit. Отдельного `POST /me/messages` нет.

### Error codes

| Code                             | HTTP |
| -------------------------------- | ---- |
| `application_invite_required`    | 403  |
| `application_forbidden`          | 403  |
| `application_already_open`       | 409  |
| `application_not_found`          | 404  |
| `application_incomplete`         | 422  |
| `consent_required`               | 422  |
| `application_invalid_transition` | 409  |
| `application_self_review`        | 403  |
| `validation_error`               | 422  |

### Value sourcing

| Action                  | Value         | Source                                                                                                                                                    |
| ----------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| create                  | inviteId      | `invites.findUnusedRedemptionForUser` → invite_id                                                                                                         |
| create                  | id            | UUID v7                                                                                                                                                   |
| latest app              | row           | `updated_at DESC, id DESC`                                                                                                                                |
| submit consents         | ok/fail       | `profiles.hasCurrentConsents` vs `privacy_documents` current versions                                                                                     |
| current consent version | string        | max published version per document in `privacy_documents` (profiles owns query)                                                                           |
| approve/reject reason   | text          | request body, stored `decision_reason`, shown on S05                                                                                                      |
| concurrency             | status change | SQL conditional update                                                                                                                                    |
| outbox payload          | json          | `{ applicationId, userId, status, reason?: string }` — reason only for approved/rejected; notifications must not put PII from candidateData into Telegram |
| outbox idempotency      | key           | `{applicationId}:{eventType}:{updatedAt ISO}`                                                                                                             |
| cooldown days           | number        | settings `reapplyCooldownDays`                                                                                                                            |
| S05 labels              | strings       | i18n keys `application.status.*`                                                                                                                          |

### Key invariants

- One open application per user (DB).
- Create needs unused redemption; approved without membership blocks create and stays candidate.
- Submit needs both current consents + complete candidateData.
- Status mutations conditional; self-review denied.
- Approve ≠ membership.
- Audit metadata: ids/status/reason only, no full candidateData dump.
- Domain pure transitions; HTTP maps codes above.

### Security model

- App / admin cookie sessions; RBAC on server.
- Cross module reads only via public module APIs (invites, profiles).
- 152-ФЗ: S04 fields only; list view minimizes PII.

### Configuration required

- None new.

### UI

- **S04**: form, consents, save draft, submit; shown for `draft` and when opening create.
- **S05**: badge for submitted / needs_info / approved / rejected / withdrawn; reason; admin messages; withdraw if open; CTA home deferred (feature 10) when approved.
- **A03**: filters, list (no drafts by default), detail, actions; phone OK.
- Redeem success CTA → S04.

### Critical test scenarios

| Scenario                                                         | AC         |
| ---------------------------------------------------------------- | ---------- |
| Unused redemption → create → candidate; second create 409        | AC-1       |
| Approve → still candidate, no membership, create forbidden       | AC-7, AC-8 |
| Withdraw → visitor; create without new invite → invite_required  | AC-7       |
| Submit without consents / incomplete fields                      | AC-3       |
| needs_info → patch → submit                                      | AC-2, AC-4 |
| Parallel approve + withdraw → one wins, other invalid_transition | AC-4       |
| Self-review forbidden                                            | AC-5       |
| Reject without reason 422; with reason OK                        | AC-5       |

## Build plan

1. [x] Domain transitions + candidateData validation + tests → **AC-2**, **AC-4**, **AC-9**
2. [x] Invites public `listRedemptionsForUser`; profiles public `hasCurrentConsents` / consent-versions → **AC-1**, **AC-3**, **AC-9**
3. [x] Principal: `approved` without membership → `candidate`; MatrixPolicy `canOpenApplication` → **AC-1**, **AC-7**
4. [x] Applications infra + outbox in txn + HTTP + contracts + audit → **AC-1**–**AC-8**
5. [x] Web S04/S05 + redeem CTA + i18n → **AC-6**, **AC-9**
6. [x] Admin A03 + i18n → **AC-5**, **AC-9**

## Consequences

**Positive**: Q02 closed; no approved/visitor hole; clear seams for 10/11; depcruise safe redemption/consent reads.

**Negative / tradeoffs**: Approved candidate waits for feature 10 for club home; free text professionalCategory.

**Neutral**: One way admin messages; candidate answers by editing the form.

## Follow-up

- [ ] Feature 10: membership + number on approve; principal becomes member; optional Q02 superadmin revisit.
- [ ] Feature 11: outbox → Telegram (strip PII).
- [ ] Optional closed enum for professionalCategory.
- [ ] Retention job rejected/withdrawn after 90 days (0002).

## Rationale

See [rationale.md](./rationale.md).
