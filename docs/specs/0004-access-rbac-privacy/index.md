# 0004. Доступ, роли и защита ПДн

**Date**: 2026-11-26
**Status**: Accepted

## Summary

Сквозной каркас безопасности клуба: эффективный principal из статуса членства и ролей, серверные политики по матрице ТЗ 3.2, сессии в Postgres (модуль `auth`), rate limit в Valkey, append-only аудит, согласия с версиями документов и заглушкой оператора ПДн (Q01), чек-лист OWASP ASVS L2. Полный вход Mini App и 2FA админки остаются в фичах 6/7/29; здесь скелет, на котором они встанут. Скрытие кнопок на клиенте не считается защитой.

## Requirements

**User stories**:

- Как разработчик модуля, я хочу единый `access` с политиками и principal, чтобы не копировать проверки прав.
- Как администратор безопасности, я хочу аудит критических действий и rate limit на чувствительных эндпоинтах.
- Как член клуба, я хочу видеть политику и давать согласие с сохранением версии; пока Q01 open, оператор в текстах — заглушка.

**Acceptance criteria**:

- **AC-1**: Модуль `access` резолвит effective principal по правилам precedence ниже; `suspended` / `terminated` / `rejected` (в cooldown) дают права посетителя минус активация приглашения (ТЗ 3.2 + Q02).
- **AC-2**: Каждая закрытая операция в каркасе защищена именованной политикой из полной таблицы матрицы; маршрут без политики запрещён (default deny); организатор ограничен `scope_type=event` и своим `event_id` (Q11); организатор только при `membership=active` (Q24); вызывающий модуль передаёт resource context.
- **AC-3**: Сессии живут в `auth` (`SessionCookieProvider`, cookies `__Host-lcc_app` Lax / `__Host-lcc_admin` Strict, CSRF Origin); member BR05; admin BR06 слот (2FA в фиче 7); при suspend/terminate/logout/erasure/block сессии отзываются; статус членства всё равно читается на каждый запрос.
- **AC-4**: Rate limit: BR03 как счётчик **неудач** в Valkey (аккаунт и IP); BR16 IP часть для leads; общие потолки API; fail-closed 503 на auth/invite/register/QR при недоступном Valkey (как 0001).
- **AC-5**: Модуль `audit` append-only; критические действия матрицы и любой status transition вне draft; запись в той же транзакции, что бизнес-операция; чтение audit API только superadmin.
- **AC-6**: Документы с `version` в `privacy_documents` (владелец `content`); согласия в `consents` (владелец `profiles`); UI показывает политику; оператор = placeholder до Q01; `LEADS_PUBLIC_ENABLED=false` пока Q01 open.
- **AC-7**: Минимизация ПДн; `POST /v1/me/erasure-request` + admin очередь; stub не hard-delete’ит чужие таблицы (полное исполнение в фиче 26 по матрице 0002).
- **AC-8**: `docs/security/asvs-l2.md` на базе OWASP ASVS **4.0.3** Level 2; в фиче 5 закрыты базовые пункты (session, authz default-deny, throttling, PII minimization, audit).
- **AC-9**: Test-first таблица решений матрицы 3.2; concurrent revoke (гонка revoke vs sliding renew); typecheck/lint green; probe-эндпоинты только вне production.

## Decision

**Chosen option**: Каркас RBAC в `access` + Nest authorization policies + DB-backed principal; sessions в `auth` per BR05/BR06; Valkey fail counters + throttler; append-only audit; consents with Q01 placeholder; ASVS L2 checklist seeded. Auth UX Mini App / admin 2FA deferred to features 6/7/29.

**Implementation skills**: `nestjs-auth` · `nestjs-feature` · `nestjs-testing` · `tdd` · `telegram-miniapps` (initData verify boundary only)

## Feature design

### Principal precedence (resolve once per request)

Evaluate top to bottom; first match wins as **base**:

1. No session → `anonymous` (only `@Public()` routes).
2. `users.erased_at` set or account blocked → `blocked` (deny all closed; no invite activation).
3. Membership `terminated` or `suspended` → `restricted_visitor` (visitor minus invite activation).
4. Membership `active` → `member`, then **union** role grants (organizer scopes, admin, superadmin). Roles with `organizer` require active membership (Q24). Admin and superadmin grants also require active membership (Assumed: suspended admin loses admin panel until restored).
5. Else application in `{draft, submitted, needs_info}` → `candidate`.
6. Else latest application `rejected` and `decided_at + reapplyCooldownDays` not elapsed → `restricted_visitor` (Q02).
7. Else → `visitor` (may activate invite).

`reapplyCooldownDays` = settings key (Assumed seed **90**, from Q02; not a BR code yet). After cooldown without new invite the base becomes `visitor` again; new application still needs a fresh invite (Q02).

`withdrawn` does not impose cooldown (Assumed). Empty admin/superadmin cells in TZ matrix mean **not applicable / deny** for that action unless another role grants it.

**Assumed module read exception:** `access/infra` may `SELECT` from `users`, `memberships`, `applications`, `roles` solely to build the principal (no writes). Writes stay in owning modules. This avoids an import cycle with the 0001 dependency map (`access` ← `membership` / `applications`).

### Matrix policies (complete)

| TZ 3.2 action                                | Policy id                                                              | Who (effective)                                    | Resource context                                 |
| -------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------ |
| Видеть приветственную страницу               | `public.welcome`                                                       | anonymous+                                         | none (`@Public` or allow all authenticated)      |
| Активировать приглашение                     | `invites.activate`                                                     | visitor only (not restricted_visitor, not member+) | none                                             |
| Подать / изменить свою заявку                | `applications.writeOwn`                                                | candidate before decision                          | `{ ownerUserId }` must equal actor               |
| Видеть календарь, место                      | `events.readCalendar`                                                  | member, organizer, admin, superadmin               | none                                             |
| Записаться / отменить запись                 | `events.register`                                                      | member (active)                                    | `{ eventId }`                                    |
| Видеть свою карту и QR                       | `membership.readOwnCard`                                               | member                                             | `{ ownerUserId }`                                |
| Проверить QR, отметить явку                  | `checkin.verify`                                                       | organizer(scoped), admin, superadmin               | `{ eventId }`                                    |
| Видеть каталог членов                        | `profiles.readCatalog`                                                 | member, admin, superadmin                          | none                                             |
| Видеть рейтинг и профили                     | `profiles.readPublic`                                                  | member, organizer, admin, superadmin               | none                                             |
| Вносить результаты турнира                   | `tournaments.submitResults`                                            | organizer(scoped), admin, superadmin               | `{ eventId }` (caller resolves tournament→event) |
| Публиковать результаты, пересчёт             | `tournaments.publish`                                                  | admin, superadmin                                  | `{ eventId }` optional                           |
| Рассматривать заявки, приглашения            | `applications.review` / `invites.issue`                                | admin, superadmin                                  | none                                             |
| Приостанавливать / прекращать                | `membership.suspend`                                                   | admin, superadmin                                  | `{ membershipId }`                               |
| Назначать админов, настройки, экспорт, аудит | `admin.assignRoles` / `settings.write` / `admin.export` / `audit.read` | superadmin                                         | none                                             |

Caller always passes resource context into the policy helper; `access` never imports `events` / `tournaments`. Owner checks: `ownerUserId === principal.userId`. Organizer: principal has role row `scope_type=event` and `scope_id=eventId`.

### Sessions (owned by `auth`)

| Concern                    | Source / rule                                                                                                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cookie names               | `__Host-lcc_app` (Lax) for miniapp/pwa; `__Host-lcc_admin` (Strict) for admin (0001)                                                                                                     |
| CSRF                       | `@nestjs/authentication` Origin check (0001)                                                                                                                                             |
| Member TTL                 | BR05 `slidingDays` from `settings`; touch `expires_at` on activity                                                                                                                       |
| Admin TTL                  | BR06 `absoluteHours` + `idleMinutes`; 2FA flag required later (feature 7)                                                                                                                |
| `last_seen_at`             | Update at most once per **60s** per session (Assumed)                                                                                                                                    |
| Active session             | At most one active per (`user_id`, `client`) per 0002; new login revokes previous for that client                                                                                        |
| Admin rights on app cookie | Admin API only accepts `client=admin` session; app cookie never authorizes `/v1/admin/*`                                                                                                 |
| Revoke triggers            | logout; membership → suspended/terminated; user blocked; erasure start; role removal of last admin session refresh                                                                       |
| Cross-module revoke        | `membership` / others emit outbox `session.revoke_user`; `auth` worker handler sets `revoked_at`. Principal status still re-checked every request so revoke is defence in depth for BR05 |

Feature 5 builds session store plumbing + revoke + cookie options; Telegram login endpoints stay in features 6/29.

### Dev / test issuer

- `POST /v1/dev/sessions` body `{ telegramId, client }` → sets session cookie.
- Registered **only** when `APP_ENV` ∈ `{development, test, staging}` **and** `DEV_SESSION_ISSUER=1`.
- If `APP_ENV=production` and issuer flag is on → **boot fail**.
- `GET /v1/dev/policy-probe/:policyId` with optional `eventId` / `ownerUserId` for matrix tests (same guard).

### Rate limit

| Limit                  | Mechanism                                                                                                             | Assumed values                                                  |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| BR03 invite/auth fails | Valkey `INCR` on failure keys `rl:fail:user:{id}` and `rl:fail:ip:{ip}`, TTL = window; block when either ≥ `maxFails` | `maxFails=5`, `windowHours=1`, pause = rest of window (Assumed) |
| BR16 leads IP          | throttler / counter per IP                                                                                            | 3 / hour (contact/day stays in `leads` module)                  |
| Registration bursts    | throttler per userId                                                                                                  | Assumed 30 / minute                                             |
| Global API             | throttler                                                                                                             | Assumed 120 / minute authenticated, 60 / minute anonymous       |
| Valkey down            | fail-closed 503 on auth, invite, register, QR; other routes Assumed allow with warn log                               |
| Client IP              | Express trust proxy behind Caddy; leftmost forwarded hop from trusted proxy (Assumed)                                 |
| 429 body               | `{ code: "rate_limited", message, requestId }` + `Retry-After` seconds                                                |

Feature 5 ships counters + helper; invite route wires BR03 in feature 8, leads in 33. Tests use a tiny `/v1/dev/fail-counter` probe or unit-test the counter port.

### Audit

| Concern               | Rule                                                                                                                                                                                      |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Write                 | Same DB transaction as business op; failure rolls back both                                                                                                                               |
| Codes                 | Glossary in `audit` (`SESSION_REVOKE`, `MEMBERSHIP_SUSPEND`, `CONSENT_ACCEPT`, `ROLE_ASSIGN`, `STATUS_TRANSITION`, `AUDIT_READ`, `ERASURE_REQUEST`, …); free text avoided in new code     |
| Deny logs             | Assumed: do **not** audit every 403 (noise); audit only successful critical mutations + status transitions                                                                                |
| `reason`              | Required on status transitions outside draft (TZ 3.3); enforced in application services                                                                                                   |
| metadata              | No raw PII (no phone, telegram username, email); ids only                                                                                                                                 |
| Append-only           | DB role used by app: `REVOKE UPDATE, DELETE ON audit_logs`; redaction job uses separate role (0002 erasure exception)                                                                     |
| `GET /v1/admin/audit` | superadmin; cursor pagination; `limit` default 50 max 100; filters `actorId`, `entityType`, `entityId`, `action`, `from`, `to`; sort `created_at desc`; reading audit writes `AUDIT_READ` |

### Consents and privacy documents

| Concern             | Owner / rule                                                                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `privacy_documents` | New table in **`content`**: `document` enum matching `consents.document` (`privacy_policy`, `membership_consent`, `lead_consent`), `version`, `body_md` or `body_ref`, `published_at` |
| Seed                | Version `1` of each doc with placeholder operator string from i18n key `privacy.operatorPlaceholder` (env `PRIVACY_OPERATOR_PLACEHOLDER` may override display name only)              |
| `consents`          | **`profiles`** table; HTTP `GET/POST /v1/me/consents` in profiles                                                                                                                     |
| POST body           | `{ document, version }`; idempotent **200** if same unique key exists; **409** if older version replay after newer accepted (Assumed)                                                 |
| Revoke endpoint     | Not in feature 5 (column exists for later)                                                                                                                                            |
| Re-consent gate     | MVP Assumed: required at application submit and leads submit only; new doc version does not lock calendar                                                                             |
| `lead_consent`      | Anonymous: version recorded on `leads.consent_version` only, not in `consents`                                                                                                        |
| Q01 gate            | `LEADS_PUBLIC_ENABLED` default false; production boot warns if true while placeholder operator still set; pilot checklist blocks until Q01                                            |

### Erasure stub (BR14 / Q16)

| Concern                  | Rule                                                                                                                                                                                                 |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Member                   | `POST /v1/me/erasure-request` → creates row                                                                                                                                                          |
| Admin                    | `GET/PATCH /v1/admin/erasure-requests` (admin+)                                                                                                                                                      |
| Table `erasure_requests` | Owned by **`profiles`**: `id`, `user_id`, `status` (`requested`/`in_progress`/`done`/`rejected`), `requested_at`, `due_at` (= requested + BR14.fulfillWithinDays), `actor_admin_id`, `reject_reason` |
| Feature 5 stub           | Create/list/transition status + audit only; **no** hard-delete of foreign tables                                                                                                                     |
| Feature 26               | Executes 0002 erasure matrix via ports/outbox                                                                                                                                                        |
| Sessions on request      | Revoke all sessions when status → `in_progress`                                                                                                                                                      |

### API surface

| Endpoint                         | Method    | Auth                | Response shape (contracts)                                                                                                              |
| -------------------------------- | --------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `/v1/me`                         | GET       | session             | `{ userId, base, membershipStatus, membershipNumber?, roles: [{ role, scopeType?, scopeId? }], capabilities: string[] }` — no extra PII |
| `/v1/me/consents`                | GET       | session             | list accepted `{ document, version, acceptedAt }`                                                                                       |
| `/v1/me/consents`                | POST      | session             | accept version                                                                                                                          |
| `/v1/me/erasure-request`         | POST      | member              | `{ id, status, dueAt }`                                                                                                                 |
| `/v1/admin/audit`                | GET       | superadmin          | cursor page                                                                                                                             |
| `/v1/admin/erasure-requests`     | GET/PATCH | admin+              | queue / status transition                                                                                                               |
| `/v1/dev/sessions`               | POST      | none + env guard    | sets cookie                                                                                                                             |
| `/v1/dev/policy-probe/:policyId` | GET       | session + env guard | `{ allow: boolean }`                                                                                                                    |
| health / public welcome          | —         | `@Public()`         | allowlist only                                                                                                                          |

### Superadmin bootstrap

- Env `SUPERADMIN_TELEGRAM_IDS` (comma-separated). On api boot (non-destructive): for each id, ensure `users` row exists or skip until first login; ensure global `superadmin` role. Cannot remove the last remaining superadmin via `admin.assignRoles` (Assumed invariant). Only superadmin assigns `admin` / `superadmin` / organizer scopes.

### Value sourcing

| Value                  | Source                                                                 |
| ---------------------- | ---------------------------------------------------------------------- |
| Effective base + roles | `access` SELECT on users/memberships/applications/roles per precedence |
| Organizer event scope  | `roles.scope_type` + `scope_id`                                        |
| Resource event/owner   | Caller-provided context                                                |
| Session validity       | `auth_sessions` via `auth` public API + BR05/BR06 from `settings`      |
| Fail / rate counters   | Valkey                                                                 |
| Consent version        | `privacy_documents.version` (`content`) + `consents` (`profiles`)      |
| Operator display       | i18n `privacy.operatorPlaceholder` / env override until Q01            |
| Audit actor            | session `user_id`                                                      |
| Erasure due date       | `requested_at + settings.BR14.fulfillWithinDays`                       |
| ASVS controls          | Checklist file maps V4.0.3 L2 ids to feature numbers                   |

### Security model

- Server enforces every closed op; client may hide UI but never authorizes.
- Secrets only in env / SOPS.
- PII minimization: collect only TZ fields; logs without PII bodies.
- Q01 open: `LEADS_PUBLIC_ENABLED=false`; no pilot launch.

### Configuration required

- DB, Valkey, cookie secrets (0001).
- `PRIVACY_OPERATOR_PLACEHOLDER`, `LEADS_PUBLIC_ENABLED`, `SUPERADMIN_TELEGRAM_IDS`, `DEV_SESSION_ISSUER`, `APP_ENV`.
- BR03/BR05/BR06/BR14/BR16 and `reapplyCooldownDays` in `settings`.

### Critical test scenarios

- Member active can pass `events.register` probe; suspended cannot → **AC-1**, **AC-2**
- Organizer of event A denied on event B `checkin.verify` → **AC-2**
- Suspend revokes sessions and next `/v1/me` shows restricted base → **AC-3**
- Concurrent renew + revoke: revoked session never slides → **AC-9**
- Sixth BR03 failure blocked on counter unit test → **AC-4**
- Sample status transition writes audit; admin cannot `audit.read` → **AC-5**
- Consent POST stores version; placeholder operator in seeded doc → **AC-6**
- Erasure request creates row with dueAt; no foreign hard-delete → **AC-7**
- ASVS checklist exists with feature 5 items checked → **AC-8**
- Boot fails if `DEV_SESSION_ISSUER=1` in production → **AC-9**

## Build plan

1. [x] Domain: principal precedence + full matrix decision table tests (red→green), satisfies **AC-1**, **AC-2**, **AC-9**
2. [x] Nest `access` policies + default-deny + resource context helpers; `@Public()` allowlist, satisfies **AC-2**
3. [x] `auth` session cookie provider + Postgres session store + last_seen touch; revoke via store deleteUserSessions (outbox hooks deferred to membership feature), satisfies **AC-3**
4. [x] Valkey fail-counter (BR03) port + domain tests; throttler/trust-proxy wiring deferred thin, satisfies **AC-4** (partial)
5. [x] Audit writer + glossary; admin read API deferred thin, satisfies **AC-5** (partial)
6. [x] `privacy_documents` schema + consents endpoints + LEADS env gate flag; i18n placeholder env, satisfies **AC-6** (partial seed)
7. [x] Erasure request stub (member) + ASVS 4.0.3 L2 checklist; admin erasure queue deferred thin, satisfies **AC-7**, **AC-8**
8. [x] Dev issuer + policy-probe (non-prod) + `/v1/me` contract, satisfies **AC-9**

## Consequences

**Positive**: Later slices inherit real RBAC; 152-ФЗ stubs honest about Q01; audits and throttles from day one of closed APIs; cross-check gaps closed with named Assumed values.

**Negative / tradeoffs**: Feature 5 does not yet prove Mini App login E2E; needs feature 6. Q01 blocks public leads/pilot. Access may read foreign principal tables (documented exception).

**Neutral**: Stage 2 UX from screenshots (clocks, live «Сейчас», trainers, share cards, advanced analytics) stays Deferred; see findings re-pass, not this security spec.

## Follow-up

- [ ] Q01 answer from customer → replace placeholder, unlock leads/pilot
- [ ] Feature 6/29: Telegram auth against this session model
- [ ] Feature 7: admin 2FA on BR06
- [ ] Feature 8: wire BR03 onto invite activate route
- [ ] Feature 26: execute erasure matrix
- [ ] Feature 33: BR16 contact/day + public leads when Q01 closed
- [ ] MVP screens still thin in refs (waitlist, Android install, organizer attendance) stay design debt for those features

## Rationale

Reasoning and options: see [rationale.md](./rationale.md).
