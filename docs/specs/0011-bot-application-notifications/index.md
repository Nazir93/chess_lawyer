# 0011. Бот: запуск и уведомления о заявке

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Telegram бот принимает webhook с проверкой секретного заголовка и дедупликацией `update_id`. Команды `/start` и `/help` отвечают по статусу principal. Menu Button и описание бота настраиваются при старте API. Worker читает outbox `application.*` и через модуль `notifications` шлёт кандидату сообщение в бот плюс строку `in_app` (без ПДн из заявки). Токен бота только в серверном env.

## Requirements

**User stories**:

- Как посетитель / кандидат / член, я получаю понятный ответ на `/start` и могу открыть Mini App с кнопки меню.
- Как кандидат, я получаю в Telegram уведомление при принятии заявки, запросе уточнения и решении.
- Как сервер, я не обрабатываю одно обновление дважды и не принимаю webhook без секрета.

**Acceptance criteria**:

- **AC-1**: `POST /v1/telegram/webhook` (public): проверяет `X-Telegram-Bot-Api-Secret-Token` constant-time против `TELEGRAM_WEBHOOK_SECRET`; mismatch → 401. После durable claim `telegram_updates` (`update_id` PK) отвечает 200. Повтор того же `update_id` → 200 без повторной работы (идемпотентный claim).
- **AC-2**: Обработка `message` с `/start` или `/start <payload>` и `/help` (и кнопки). Ответ зависит от principal по `telegram_id` → user → `PrincipalLoader`: visitor (как получить приглашение), candidate (статус latest application, без внутренних оценок), member (приветствие + кнопка Mini App), restricted/blocked (краткий отказ). Нет user → visitor copy. `start=invite_<code>`: подсказка открыть приложение (redeem в Mini App/PWA, бот код не погашает).
- **AC-3**: При старте API (или явная команда `pnpm --filter @lcc/server bot:setup`): `setWebhook` (HTTPS URL + secret + `allowed_updates=["message"]`), `setChatMenuButton` web_app на `APP_ORIGIN`, `setMyDescription` / `setMyShortDescription` / `setMyName` из i18n/config (закрытый клуб, вход по приглашению). Local без публичного HTTPS: setup пропускает webhook, логирует skip (polling не в MVP).
- **AC-4**: Worker drain unpublished `outbox_messages` с topic `application.submitted` | `application.needs_info` | `application.approved` | `application.rejected`. Для каждого: создать `notifications` канал `bot` + `in_app` (одна логическая доставка, идемпотентность по `payload.idempotencyKey` / unique attempt), отправить `sendMessage` через Bot API. Текст без ФИО/контактов/`candidateData`; reason только если уже был на S05 (короткий, без ПДн полей формы). `publishedAt` outbox после успешной записи notification (send may retry).
- **AC-5**: Доставка: `delivery_status` pending→sent|failed|skipped; `attempts++`; 429 → retry with backoff (BullMQ or outbox republish); user never started bot → `skipped` + template hint (не падать). Системные шаблоны заявки неотключаемы (prefs ignore).
- **AC-6**: `notifications` единственный модуль, вызывающий Telegram Bot HTTP. Токен/`TELEGRAM_WEBHOOK_SECRET` только env; не в клиенте, не в логах, не в audit metadata. `GET` webhook path не существует.
- **AC-7**: Тесты: secret reject; duplicate update_id; /start visitor/candidate/member (mocked Telegram + principal); outbox → notification rows + send mock; typecheck/depcruise green. Карта 0001: `notifications` → `auth` (claim updates), `access`, `settings`, `audit`.

## Decision

**Chosen option**: Webhook (not long polling) on API; claim in `telegram_updates` via auth public API; command handling + outbound sends in `notifications`; worker drains application outbox to bot+in_app; BotFather-like setup via Bot API on boot when `TELEGRAM_WEBHOOK_URL` set.

**Implementation skills**: `telegram-bots` · `nestjs-feature` · `nestjs-production` · `tdd` · `nestjs-testing`

## Feature design

### Data model (existing tables; migration only if unique on notifications missing)

| Table              | Owner         | Use                                               |
| ------------------ | ------------- | ------------------------------------------------- |
| `telegram_updates` | auth          | PK `update_id` claim                              |
| `outbox_messages`  | infra         | source topics from applications                   |
| `notifications`    | notifications | `channel` bot + in_app, template, payload, status |

**Assumed**: add unique index `(user_id, template, (payload->>'idempotencyKey'))` WHERE idempotencyKey present OR store `idempotency_key` text column — prefer reading existing unique via `idempotency_keys` table for send op `notify.bot` keyed by outbox idempotencyKey. Use `idempotency_keys` (userId=recipient, operation=`notify.application`, key=idempotencyKey) to skip duplicate sends.

### Module seams

```
POST /v1/telegram/webhook
  → notifications.TelegramWebhookService
       → auth.claimTelegramUpdate(updateId)  // INSERT ON CONFLICT DO NOTHING RETURNING
       → if claimed: handleUpdate (commands)
Worker
  → notifications.OutboxApplicationConsumer
       → insert notifications (bot + in_app)
       → TelegramBotClient.sendMessage
       → mark outbox publishedAt
```

**0001 map update**: `notifications` may import `auth`, `access`, `settings`, `audit`.

### Templates (i18n keys, Russian copy in packages/i18n)

| Template                 | Trigger | Bot text gist                           |
| ------------------------ | ------- | --------------------------------------- |
| `application.submitted`  | outbox  | Заявка принята к рассмотрению           |
| `application.needs_info` | outbox  | Нужно уточнение (откройте приложение)   |
| `application.approved`   | outbox  | Заявка одобрена; откройте приложение    |
| `application.rejected`   | outbox  | Решение по заявке (откройте приложение) |
| `bot.start.visitor`      | /start  | Как получить приглашение                |
| `bot.start.candidate`    | /start  | Статус заявки + открыть app             |
| `bot.start.member`       | /start  | Добро пожаловать + открыть app          |
| `bot.help`               | /help   | Кратко о клубе и поддержке              |

Inline WebApp button: `{ text, web_app: { url: APP_ORIGIN } }`.

### API

| Endpoint                    | Auth          | Notes |
| --------------------------- | ------------- | ----- |
| `POST /v1/telegram/webhook` | secret header | AC-1  |

No admin HTTP in this feature for templates (A10 later).

### Env

| Var                       | Required                     | Notes                                       |
| ------------------------- | ---------------------------- | ------------------------------------------- |
| `TELEGRAM_BOT_TOKEN`      | staging/prod api+worker      | already                                     |
| `TELEGRAM_BOT_USERNAME`   | optional                     | already                                     |
| `TELEGRAM_WEBHOOK_SECRET` | staging/prod when webhook on | 1–256 chars                                 |
| `TELEGRAM_WEBHOOK_URL`    | staging/prod                 | full HTTPS URL to webhook; empty = skip set |
| `APP_ORIGIN`              | already                      | Mini App URL for menu button                |

### Value sourcing

| Action             | Value       | Source                                                                                             |
| ------------------ | ----------- | -------------------------------------------------------------------------------------------------- |
| update claim       | update_id   | Telegram Update                                                                                    |
| principal          | base/status | PrincipalLoader by telegram_id → user id                                                           |
| application status | for /start  | principal application facts / latest app API                                                       |
| notify text        | string      | i18n templates; reason truncated from payload if present (approved/rejected) without candidateData |
| idempotency        | key         | outbox payload.idempotencyKey                                                                      |

### Key invariants

- notifications sole Telegram HTTP client.
- Webhook 2xx only after claim attempt; work after claim success.
- No PII from candidateData in Telegram text.
- Duplicate outbox/update safe.
- System application templates not preference-gated.

### Security model

- Secret header; HTTPS webhook in staging/prod.
- Token never logged (redact in HTTP client errors).
- Rate: rely on Telegram + our send backoff.

### Critical test scenarios

| Scenario                                      | AC  |
| --------------------------------------------- | --- |
| Bad secret → 401                              | 1   |
| Same update_id twice → one handler run        | 1   |
| /start visitor / candidate / member           | 2   |
| Outbox approved → bot+in_app rows + send mock | 4   |
| Duplicate outbox key → one send               | 4,5 |
| Token absent from logs on send failure        | 6   |

## Build plan

1. [x] Env + auth `claimTelegramUpdate` public API; 0001 map → **AC-1**, **AC-7**
2. [x] TelegramBotClient (sendMessage, setWebhook, setMenuButton, setDescriptions) + redact → **AC-3**, **AC-6**
3. [x] Webhook HTTP + /start /help handlers → **AC-1**, **AC-2**
4. [x] Worker outbox consumer → notifications bot+in_app → **AC-4**, **AC-5**
5. [x] Boot setup hook when WEBHOOK_URL set; i18n strings → **AC-3**
6. [x] Tests unit + live/mocked → **AC-7**

## Consequences

**Positive**: Closes UC01 notify gap; follows telegram-bots delivery contract; keeps module boundary on outbound Telegram.

**Negative / tradeoffs**: Local webhook needs tunnel; Menu setup tied to API boot; in_app center UI still feature 32 (rows ready).

**Neutral**: Push channel deferred (feature 30); admin new-application bot alerts deferred (A02).

## Follow-up

- [ ] Feature 32: S16 inbox UI over `in_app` rows
- [ ] Feature 30: Web Push twin of bot templates
- [ ] Admin alerts for new applications (TZ §8)
- [ ] Retention job for `telegram_updates` (0002: 30 days)

## Rationale

See [rationale.md](./rationale.md).
