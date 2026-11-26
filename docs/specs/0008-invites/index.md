# 0008. Приглашения (выдача и активация)

**Date**: 2026-11-26
**Status**: In Progress

## Summary

S03 и A05: администратор выдаёт именное или групповое приглашение (Q12), код хранится только хэшем. Кандидат активирует его в Mini App или PWA по deep link или ручному вводу. Срок BR01, лимиты BR02, перебор BR03, конкурентное погашение атомарно. Заявка кандидата (S04) остаётся фиче 9; после погашения показывается CTA к ней.

## Requirements

**User stories**:

- Как администратор, я создаю именное или групповое приглашение, копирую ссылку или код, вижу журнал и могу отозвать.
- Как посетитель (visitor), я открываю deep link или ввожу код и активирую приглашение, если оно ещё действительно.
- Как сервер, я не принимаю повтор, отзыв, истечение или исчерпание и не даю двум одновременным активациям последнего слота обеим пройти.

**Acceptance criteria**:

- **AC-1**: `POST /v1/admin/invites` (admin/superadmin) создаёт приглашение `kind=named|group`. Срок `expiresAt = now + BR01.days`. `maxUses`: named = BR02.namedMaxUses (1), group = body или BR02.groupMaxUses (≤20). Ответ один раз отдаёт plaintext `code` и `deepLink` / `startParam`. В БД только `codeHash`.
- **AC-2**: `GET /v1/admin/invites` список с фильтрами status/kind; `POST /v1/admin/invites/:id/revoke` → `status=revoked`, `revokedAt`. Журнал погашений: `GET /v1/admin/invites/:id/redemptions`.
- **AC-3**: `POST /v1/invites/redeem` (сессия app, `invites.activate` = visitor) принимает `{ code }` или использует `startParam` `invite_<code>`. Успех: строка в `invite_redemptions`, `usedCount++`, при `usedCount >= maxUses` → `exhausted`. Ответ `{ inviteId, kind, next: "application" }` (CTA, без создания заявки).
- **AC-4**: Ошибки с кодами: `invite_invalid`, `invite_expired`, `invite_revoked`, `invite_exhausted`, `invite_already_redeemed` (тот же user+invite), `invite_forbidden` (не visitor / restricted). Экраны S03 показывают понятный текст из i18n.
- **AC-5**: Две параллельные активации последнего использования: ровно одна 200, вторая ошибка (`invite_exhausted` или conflict). Гарантия: транзакция `UPDATE … WHERE used_count < max_uses RETURNING` + unique `(invite_id, user_id)`.
- **AC-6**: BR03 fail-counter на неудачный redeem (по userId и IP); при блокировке 429 `rate_limited`. Успех сбрасывает счётчик пользователя.
- **AC-7**: Mini App: Bootstrap читает `start_param` / `startParam` вида `invite_<code>` и ведёт на S03. PWA: `?invite=` или ручной ввод на S03. Админка A05: форма выдачи + список + отзыв + copy link.
- **AC-8**: Аудит: `INVITE_ISSUE`, `INVITE_REVOKE`, `INVITE_REDEEM` (Assumed codes). Тесты: issue→redeem; concurrent last use; expired/revoked/exhausted; wrong code increments fail-counter; typecheck/depcruise green.

## Decision

**Chosen option**: Opaque `base64url` code (~22 chars), SHA-256(+pepper) at rest; named + group per Q12/BR01/BR02; redeem records redemption only (application in feature 9); deep link `invite_<code>`; `intended_for` free-text label; admin/superadmin issue only.

**Implementation skills**: `tdd` · `nestjs-feature` · `nestjs-data` · `nestjs-testing` · `telegram-miniapps`

## Feature design

### Data model (existing tables, no migration Assumed)

| Table                | Use                                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| `invites`            | `codeHash`, `kind`, `intendedFor`, `createdBy`, `expiresAt`, `maxUses`, `usedCount`, `status`, `revokedAt` |
| `invite_redemptions` | `(inviteId, userId)` unique, `redeemedAt`                                                                  |

Statuses: `active` → `exhausted` | `expired` (lazy on read) | `revoked`.

### Code & link

- Generate: `randomBytes(16).toString("base64url")`.
- Hash: `sha256(code + ":" + INVITE_CODE_PEPPER)` hex. Pepper: env `INVITE_CODE_PEPPER` (required in staging/production; local default allowed).
- `startParam` / deep link path: `invite_<code>` (Telegram startapp limit; code alphabet URL-safe).
- PWA URL: `{APP_ORIGIN}/?invite=<code>` → S03.

### API

| Endpoint                                | Auth                             | Notes                                           |
| --------------------------------------- | -------------------------------- | ----------------------------------------------- |
| `POST /v1/admin/invites`                | admin session + `invites.issue`  | body: kind, intendedFor?, maxUses? (group only) |
| `GET /v1/admin/invites`                 | admin                            | query: status?, kind?, cursor?                  |
| `POST /v1/admin/invites/:id/revoke`     | admin                            | 204                                             |
| `GET /v1/admin/invites/:id/redemptions` | admin                            | list                                            |
| `POST /v1/invites/redeem`               | app session + `invites.activate` | body `{ code }`                                 |

### Value sourcing

| Value                  | Source                                                       |
| ---------------------- | ------------------------------------------------------------ |
| BR01 days              | `settings.getBusinessRule("BR01")`                           |
| BR02 max uses          | `settings.getBusinessRule("BR02")`                           |
| BR03                   | `FailCounterStore` + `getBusinessRule("BR03")`               |
| code plaintext         | generated once at issue, never stored                        |
| codeHash               | SHA-256(code + pepper)                                       |
| deepLink / startParam  | `invite_` + code; APP_ORIGIN / bot username for display      |
| concurrent capacity    | SQL `used_count < max_uses` in same txn as insert redemption |
| principal for redeem   | `visitor` only (`MatrixPolicy.invitesActivate`)              |
| next step after redeem | constant `"application"` (feature 9)                         |

### UI

- **S03** (web): states loading / form / success (CTA application placeholder) / errors per AC-4. Shared Mini App + PWA; platform only supplies startParam vs query.
- **A05** (admin): create form (kind, label, optional group maxUses), result panel with copy code/link, table with revoke.

### Security model

- Code never logged. Pepper only in server env.
- Rate limit BR03 on redeem failures.
- Issue/revoke only admin cookie + role.
- No PII beyond optional `intended_for` label.

### Critical test scenarios

| Scenario                                                                      | AC               |
| ----------------------------------------------------------------------------- | ---------------- |
| Issue named → redeem once → second redeem same user `invite_already_redeemed` | AC-1, AC-3, AC-4 |
| Group maxUses=1: two parallel redeems → one ok one fail                       | AC-5             |
| Expired / revoked / exhausted codes                                           | AC-4             |
| 5 wrong codes → 429                                                           | AC-6             |
| Restricted visitor cannot redeem                                              | AC-4             |
| Non-admin cannot POST admin/invites                                           | AC-1             |

## Build plan

1. [x] Domain: hash/verify code, status decision (expired/revoked/exhausted), pure redeem outcome + tests → **AC-4**, **AC-5**, **AC-8**
2. [x] Infra: invite repo (issue, revoke, atomic redeem txn) + pepper env → **AC-1**, **AC-5**
3. [x] HTTP admin issue/list/revoke/redemptions + contracts + audit → **AC-1**, **AC-2**, **AC-8**
4. [x] HTTP redeem + BR03 + live concurrent test → **AC-3**, **AC-5**, **AC-6**
5. [x] Web S03 + startParam/`?invite=` wiring + i18n → **AC-7**
6. [x] Admin A05 page in shell nav + i18n → **AC-7**

## Consequences

**Positive**: Q12 closed in product path; DB constraints already match concurrency story; clear seam for feature 9.

**Negative / tradeoffs**: `intended_for` is not enforced against Telegram identity (social trust only). Application unlock waits for feature 9.

**Neutral**: Lazy `expired` status on read vs cron; either is fine if redeem rejects by `expiresAt`.

## Follow-up

- [ ] Feature 9: open application only if user has a redemption (policy seam).
- [ ] Feature 33 / A12: «выдать приглашение» from lead binds `leads.inviteId`.
- [ ] Stage 2: members invite others.
- [ ] Optional: bind named invite to `telegram_id`.

## Rationale

See [rationale.md](./rationale.md).
