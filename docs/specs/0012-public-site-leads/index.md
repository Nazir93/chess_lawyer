# 0012. Публичный сайт клуба и заявки интереса

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Публичный лендинг на Astro отдаёт готовый HTML (W01–W03) с SEO обвязкой. Форма шлёт `POST /v1/public/leads` в модуль `leads` с согласием, капчей и лимитами BR16. Админка A12 ведёт статусы и одной кнопкой выдаёт именное приглашение через `invites`. Пока Q01 и Q33 открыты, приём заявок и индексация выключены флагами. Метрика только после согласия на cookie.

## Requirements

**User stories**:

- Как будущий член, я нахожу клуб в поиске, читаю о нём и оставляю заявку интереса.
- Как администратор, я вижу заявки в A12, меняю статус и выдаю именное приглашение одной кнопкой.
- Как администратор, я получаю в бот короткое уведомление без ПДн о новой заявке.
- Как оператор, я уверен, что заявки не копятся дольше BR15 и что до ответа на Q01/Q33 сайт не индексируется и форма не принимает боевые данные без флагов.

**Acceptance criteria**:

- **AC-1**: `apps/site` отдаёт W01 (секции по ТЗ 5.2) и W03 документы (`/privacy`, `/consent`, `/cookies`) плюс 404 как статический HTML без обязательного JavaScript для чтения контента. Есть `title`, `description`, `canonical`, Open Graph, JSON-LD `Organization`, `robots.txt` (с `Clean-param` для Яндекса), `sitemap.xml` через `@astrojs/sitemap`. Черновые тексты из i18n пока Q33 open.
- **AC-2**: Пока `SITE_INDEXING=false` (default, Q33): `robots.txt` Disallow `/`, meta/`X-Robots-Tag` noindex на всех страницах сайта. Когда true: Allow и индекс разрешён. `app.` и `admin.` всегда `noindex` (уже в клиентах; проверить headers/meta).
- **AC-3**: `POST /v1/public/leads` `@Public`: требует `LEADS_PUBLIC_ENABLED=true` иначе 503 `leads_disabled`. Проверяет Origin/Referer против `PUBLIC_SITE_ORIGIN`. Требует `consent=true` + `consentVersion` = актуальная `lead_consent` из `privacy_documents`. Honeypot поле пустое. Капча: Yandex SmartCaptcha server verify; в non-production при пустом `SMARTCAPTCHA_SERVER_KEY` допускается bypass только с заголовком `X-Lcc-Captcha-Bypass` = `CAPTCHA_BYPASS_TOKEN` (не в production). BR16: ≤ `maxPerIpPerHour` с IP (Valkey, fail-closed 503 если Valkey down) и ≤ `maxPerContactPerDay` на `contact_hash`. Ответ **одинаковый** 202 `{ ok: true }` на create и на повтор по контакту (upsert полей, `status` остаётся если не `spam`/`declined` → иначе не реактивировать без явного admin; Assumed: повтор обновляет name/comment/utm и ставит `new` только если предыдущий был `new` или `contacted`).
- **AC-4**: Уникальность по `contact_hash` = SHA-256 нормализованного контакта (telegram username lower без `@`; phone digits E.164-like). Поля W02: name, contactKind+contactValue, practiceArea?, chessLevel?, comment≤500, source=`site_form`, utm jsonb. Outbox `lead.created` при первом insert (не на чистый upsert без смены статуса).
- **AC-5**: Admin A12: `GET /v1/admin/leads` (filter status, cursor), `GET /v1/admin/leads/:id`, `PATCH /v1/admin/leads/:id` (status transitions + adminNote). Переходы: `new`→`contacted`→`invited`|`declined`|`spam`; `contacted`→`invited`|`declined`|`spam`; из `declined`/`spam`/`invited` назад только superadmin Assumed deny (терминальные кроме note). Политика `leads.manage` = admin|superadmin. UI список+карточка в `apps/admin`.
- **AC-6**: `POST /v1/admin/leads/:id/invite` создаёт именное приглашение через публичный API `invites.issue` (`kind=named`, `intendedFor=lead.name`), пишет `invite_id`, статус `invited`, audit. Одна активная связь; повтор → 409 `lead_already_invited` если invite ещё active.
- **AC-7**: Worker: outbox `lead.created` → `notifications` bot(+optional in_app stub) всем admin/superadmin users с telegram: текст без ПДн («Новая заявка интереса») + deep link `/admin/leads/:id`. BR15: cron/poller удаляет leads где `status_changed_at` старше `retainDays` и статус в `{declined,spam,invited,contacted,new}` по правилу ТЗ (180 дней с последнего изменения статуса); при `INVITE_REDEEM` invites пишет outbox `invite.redeemed` → leads удаляет lead с этим `invite_id` сразу.
- **AC-8**: Cookie banner на сайте: Метрика (`YANDEX_METRIKA_ID`) грузится только после согласия; отказ = без счётчика. CSP: без `unsafe-inline` scripts где возможно; allow SmartCaptcha + Metrika hosts. Нет session cookies на сайте.
- **AC-9**: Контракты Zod в `packages/contracts`; строки в `packages/i18n`; depcruise: `leads` → `access`, `invites`, `settings`, `audit`, `notifications` (outbox only, no Telegram client). Тесты: domain hash/transitions; public POST happy/duplicate/disabled/rate/captcha; admin invite; purge. Lighthouse NFR15: SEO/a11y ≥95, perf ≥90 mobile — скрипт/док в verify (CI optional warn).

## Decision

**Chosen option**: Astro static site (already in 0001) + Nest `leads` module owning table/API + SmartCaptcha + feature flags for Q01/Q33 + A12 admin + outbox to notifications + BR15 purge and redeem delete.

**Implementation skills**: `nestjs-feature` · `nestjs-data` · `nestjs-testing` · `tdd` · `telegram-bots` (outbound notify only via notifications)

## Feature design

### Data model

Table `leads` already in schema 0002 (no new migration unless missing columns). Owner: `leads`.

| Field           | Notes                                                     |
| --------------- | --------------------------------------------------------- |
| contact_hash    | unique; SHA-256 hex of normalized contact                 |
| status          | `new` \| `contacted` \| `invited` \| `declined` \| `spam` |
| invite_id       | FK invites, set on issue                                  |
| consent_version | version string of `lead_consent` doc                      |
| utm             | `{ source?, medium?, campaign?, content?, term? }`        |

Enums already exist. Privacy docs seed includes `lead_consent`.

### Domain

- `normalizeContact(kind, value) → string`
- `hashContact(normalized) → hex`
- `canTransition(from, to) → boolean`
- BR16 counters: Valkey keys `lead:ip:{ip}:{yyyyMMddHH}`, `lead:contact:{hash}:{yyyyMMdd}`

### API

| Endpoint                          | Auth                         | Notes             |
| --------------------------------- | ---------------------------- | ----------------- |
| `POST /v1/public/leads`           | public + flags               | AC-3, AC-4        |
| `GET /v1/admin/leads`             | leads.manage                 | cursor pagination |
| `GET /v1/admin/leads/:id`         | leads.manage                 |                   |
| `PATCH /v1/admin/leads/:id`       | leads.manage                 | status, adminNote |
| `POST /v1/admin/leads/:id/invite` | leads.manage + invites.issue | AC-6              |

Public response always `{ ok: true }` (202). Errors: 400 validation/honeypot/consent, 401/403 captcha fail as 400 `captcha_failed`, 429 BR16, 503 disabled/Valkey.

### Admin UI (A12)

- Nav item «Заявки интереса»
- List with status filter
- Detail: fields, note, status actions, button «Выдать приглашение» → shows invite code/link once

### Site UI (W01–W03)

Design source: `docs/design/design.md` tokens + ТЗ 5.2 section order (no Figma; Q33 draft copy).

Sections order: Hero (brand + one line + CTA «Хочу в клуб» / «Написать в Telegram») → О клубе → Встречи → LCC Rating → Как вступить → FAQ → Форма → Контакты → footer (docs + «Вход для членов» → `APP_ORIGIN`).

Form: progressive enhancement; small vanilla script for captcha widget + fetch POST to `PUBLIC_API_BASE` (local) or same-origin `/api/v1/public/leads` (prod Caddy).

Draft contacts/Telegram from env `TELEGRAM_BOT_USERNAME`. No member photos until Q33.

### Env

| Var                       | Default | Notes                           |
| ------------------------- | ------- | ------------------------------- |
| `LEADS_PUBLIC_ENABLED`    | `false` | Q01 gate                        |
| `SITE_INDEXING`           | `false` | Q33 gate (build-time for Astro) |
| `PUBLIC_SITE_ORIGIN`      |         | e.g. `https://example.ru`       |
| `PUBLIC_API_BASE`         |         | site form target in local       |
| `SMARTCAPTCHA_SERVER_KEY` | empty   |                                 |
| `SMARTCAPTCHA_CLIENT_KEY` | empty   | site build                      |
| `CAPTCHA_BYPASS_TOKEN`    | empty   | local only                      |
| `YANDEX_METRIKA_ID`       | empty   | optional                        |
| `APP_ORIGIN`              |         | member login link               |
| `TELEGRAM_BOT_USERNAME`   |         | CTA bot                         |

### Value sourcing

| Action                  | Value    | Source                                                        |
| ----------------------- | -------- | ------------------------------------------------------------- |
| consent version         | string   | latest `privacy_documents` where document=`lead_consent`      |
| BR15/BR16               | numbers  | `settings` business rules                                     |
| contact_hash            | hex      | domain hash of normalized contact                             |
| invite code             | string   | `invites.issue` return                                        |
| admin notify recipients | user ids | roles admin/superadmin + users.telegram_id                    |
| indexing                | bool     | `SITE_INDEXING` at build                                      |
| operator name in docs   | string   | placeholder until Q01 (`ООО «Оператор» (уточняется)`) Assumed |

### Security model

- Public POST: Origin allowlist, captcha, honeypot, rate limits, no session cookie.
- Admin: Matrix `leads.manage` + existing admin session/CSRF.
- Bot notify: no PII in text; link to admin only.
- Site: no closed API data; CSP; Metrika after consent.
- Production refuses captcha bypass.

### Critical test scenarios

| Scenario                                          | AC         |
| ------------------------------------------------- | ---------- |
| LEADS_PUBLIC_ENABLED=false → 503                  | AC-3       |
| Valid lead → 202 + row + outbox                   | AC-3, AC-4 |
| Same contact again → 202, one row, updated fields | AC-3, AC-4 |
| IP > BR16 → 429                                   | AC-3       |
| Bad captcha → 400                                 | AC-3       |
| Admin list/patch/invite                           | AC-5, AC-6 |
| invite.redeemed → lead deleted                    | AC-7       |
| SITE_INDEXING=false → noindex                     | AC-2       |
| Page HTML has hero/H1 without JS                  | AC-1       |

## Build plan

1. [x] Access policy `leads.manage` + audit actions + contracts Zod for public/admin leads → **AC-5**, **AC-9**
2. [x] `leads` domain (hash, transitions, BR16) + store + `LeadsService` public submit + admin CRUD + invite orchestration; wire invites redeem outbox `invite.redeemed`; env flags → **AC-3**, **AC-4**, **AC-6**, **AC-7**
3. [x] Worker: lead.created → admin bot notify; BR15 purge job; notifications template → **AC-7**
4. [x] Astro W01–W03 + SEO + robots gate + form script + cookie/Metrika + i18n draft copy → **AC-1**, **AC-2**, **AC-8**
5. [x] Admin A12 UI + nav; Caddy/local proxy notes; tests + verify checklist NFR15 → **AC-5**, **AC-6**, **AC-9**

## Consequences

**Positive**: UC01 starts from search; admin path to named invite; Q01/Q33 safe defaults.

**Negative / tradeoffs**: Draft copy until customer content; form needs tiny JS for captcha; public leads off until Q01.

**Neutral**: Metrika optional; Lighthouse in verify doc may be manual locally.

## Follow-up

- [x] Q01 answer → set operator texts (Асланов Назир Имамудинович, 2026-12-10); enable `LEADS_PUBLIC_ENABLED` on staging/prod when ops flips the flag.
- [ ] Q33 content/assets → replace drafts, set `SITE_INDEXING=true`, submit Search Console / Webmaster.
- [ ] Feature 8 polish if invite deep links from A12 need UX tweaks.
- [ ] Optional CI Lighthouse budget job.

## Rationale

See [rationale.md](./rationale.md).
