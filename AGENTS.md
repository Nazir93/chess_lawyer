# Lawyer Chess Club

Платформа одного шахматного клуба юристов: Telegram Mini App и PWA (одна кодовая база), Telegram бот и веб панель администратора. MVP/пилот: Москва, приглашения, RU, ПДн в РФ. Этап Global (после пилота): тот же клуб на весь мир, до ~1M, residency RU/EU/Global, RU+EN, вход Telegram и email — [docs/specs/0065-global-open-club-architecture/](docs/specs/0065-global-open-club-architecture/), план [docs/scope/global.md](docs/scope/global.md). Требования MVP: [docs/product/tz.md](docs/product/tz.md) (версия 1.1). Референсы: [docs/design/references/](docs/design/references/), [docs/design/screen-map.md](docs/design/screen-map.md). Вопросы: [docs/product/open-questions.md](docs/product/open-questions.md). Термины: [GLOSSARY.md](GLOSSARY.md).

## Stack

TypeScript монорепо (pnpm + Turborepo). Сервер: NestJS 12 модульный монолит (`api` + `worker`), Drizzle, PostgreSQL 17, Valkey + BullMQ + outbox. Клиенты: React 19 Mini App/PWA (`apps/web`), админка (`apps/admin`), публичный сайт Astro (`apps/site`). Контракты Zod в `packages/contracts`. Инфра: Docker Compose, Caddy, 2 VPS в РФ. Спека: [docs/specs/0001-stack-and-architecture/index.md](docs/specs/0001-stack-and-architecture/index.md).

## Build approach

Tracer Bullet (каждый срез сквозной: БД → API → Mini App / бот / админка / сайт, узкий, но настоящий).

## Commands

```bash
pnpm install
pnpm build:apps
pnpm dev:up          # сборка + Docker Compose local (Postgres, Valkey, api, worker, web, admin, site)
pnpm dev:down
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm depcruise       # границы модулей server + clients + packages
pnpm contracts:openapi
pnpm licenses:report
pnpm handoff:hygiene
pnpm --filter @lcc/server db:generate
pnpm --filter @lcc/server db:migrate
pnpm --filter @lcc/server seed:demo # APP_ENV=local|staging only
```

## Tooling

ESLint 9 flat config + Prettier (shared under `packages/config`), `tsc --noEmit`, `dependency-cruiser`, gitleaks (CI action + local if installed), Husky + lint-staged, Vitest. OpenAPI from Zod via `pnpm contracts:openapi` (CI diff). Secrets layout: SOPS + age under `infra/secrets` (keys issued later). CI: `.github/workflows/ci.yml` on push/PR. Line endings: LF via `.gitattributes`.

## Git

- integration: on
- branch prefix: `feat/`
- commit: per-milestone (confirm before push and PR)

## Workflow

- План: `docs/scope/index.md`. Следующий шаг всегда первый неотмеченный пункт.
- Порядок: `/architect` → `/develop` → `/check verify` → `/test` → `/check review` → `/document` → `/sync`. Уровень по умолчанию GA.
- Спеки: `docs/specs/NNNN-title.md` (владелец `/architect`). ADR: `docs/adr/` (только для трудно отменяемых решений).
- Вопрос со статусом `open` в `open-questions.md` не решай сам: спроси или запиши допущение как `Assumed` в спеке.

## Rules

### Архитектура и модули (канон качества)

- Производственный проект, не прототип: модульные границы, серверный RBAC, очередь с идемпотентностью, staging как у production, наблюдаемость и запас под NFR02/NFR13/NFR15 с первой фичи.
- Сервер режется по областям ТЗ (`auth`, `access`, `invites`, `applications`, `membership`, `profiles`, `venues`, `files`, `events`, `tournaments`, `rating`, `notifications`, `content`, `leads`, `audit`, `settings`, `admin`). Внутри модуля слои: `http` → `application` → `domain` ← `infra`. Наружу только `index.ts`.
- `domain` без NestJS и БД. Бизнес-правила не живут в контроллерах и не в React.
- Модуль пишет только в свои таблицы; чужие данные через публичный API модуля или outbox. Циклы модулей запрещены. Новый модуль только через `/architect` и обновление карты зависимостей в спеке 0001.
- `notifications` единственный шлёт в Telegram/push; `rating` единственный пишет протокол рейтинга; `settings` единственный источник BR.
- Клиент: фичи в `src/features/<name>/`; Telegram SDK только в `src/platform/*`; типы API только из `packages/contracts`; строки только в `packages/i18n`; UI примитивы в `packages/ui` (токены/темы: [docs/design/design.md](docs/design/design.md), пакет [packages/ui/AGENTS.md](packages/ui/AGENTS.md)).
- Не создавать «общие утилиты» с доменной логикой, не копировать правила в два места, не импортировать сервер из клиента и наоборот. `dependency-cruiser` в CI обязан падать на нарушение границ (AC-4).

### Безопасность и данные

- Безопасность на сервере, не в интерфейсе: каждая закрытая операция проверяет роль и статус членства (RBAC). Скрытая кнопка не является защитой. Секреты только в окружении; rate limit на чувствительные эндпоинты; критические действия в аудите.
- Личность только из данных Telegram, проверенных на сервере: initData в Mini App, Telegram Login в PWA, со свежим `auth_date`. `initDataUnsafe` не доказательство.
- Mini App и PWA делят экраны и логику; отличия (вход, тема, кнопки, уведомления, установка) живут только в слое платформы.
- PWA: service worker кэширует только оболочку, никогда ответы закрытого API и ПДн; сессия только в `HttpOnly` cookie; выход очищает кэш и push подписку.
- Публичный сайт индексируется; `app.` и `admin.` с `noindex`. На сайте нет закрытых данных и cookie сессий.
- Секреты (токен бота, ключи) только в серверной конфигурации. Никогда в клиенте, репозитории, логах.
- Минимизация ПДн по 152-ФЗ: не собирать то, чего нет в ТЗ. Видимость полей профиля определяет владелец.
- Моки, сиды и тестовые данные только с вымышленными людьми; имена и фото со скриншотов референса никуда не переносить.

### Доменные инварианты

- Регистрация на мероприятие атомарна и идемпотентна; вместимость и уникальность (мероприятие, член) гарантирует БД.
- Статусы меняются только по переходам ТЗ 3.3, права только по матрице ТЗ 3.2, значения сроков из BR01–BR16 в конфигурации (`settings`), а не в коде.
- Результаты и рейтинг не перезаписываются: новая версия и пересчёт от точки изменения. Критические действия пишутся в аудит.
- Стартовый LCC Rating 1200; внутренний рейтинг никогда не называется «официальный ФШР/FIDE».
- Интерфейс на русском, все строки в словарях (под будущий английский). Имена в коде на английском по `GLOSSARY.md`.
- Логику рейтинга, записи и прав разрабатывай test first (скилл `tdd`), ожидаемые значения из утверждённых примеров, а не пересчётом.

## Agent skills

- [scope](.agents/skills/scope/), [architect](.agents/skills/architect/), [develop](.agents/skills/develop/), [check](.agents/skills/check/), [test](.agents/skills/test/), [debug](.agents/skills/debug/), [document](.agents/skills/document/), [sync](.agents/skills/sync/), [audit](.agents/skills/audit/): `jsmastery-pro/skills`, основной процесс от плана до сдачи
- [tdd](.agents/skills/tdd/): `mattpocock/skills`, red green цикл на согласованных seams для рейтинга, записи, RBAC
- [domain-modeling](.agents/skills/domain-modeling/): `mattpocock/skills`, ведение `GLOSSARY.md` и ADR при появлении новых терминов
- [nestjs](.agents/skills/nestjs/), [nestjs-auth](.agents/skills/nestjs-auth/), [nestjs-data](.agents/skills/nestjs-data/), [nestjs-feature](.agents/skills/nestjs-feature/), [nestjs-production](.agents/skills/nestjs-production/), [nestjs-testing](.agents/skills/nestjs-testing/)
- [telegram-bots](.agents/skills/telegram-bots/), [telegram-miniapps](.agents/skills/telegram-miniapps/)

## Context files

- [apps/server/AGENTS.md](apps/server/AGENTS.md): модули NestJS, слои, depcruise
- [apps/web/AGENTS.md](apps/web/AGENTS.md): Mini App / PWA, слой платформы
- [apps/admin/AGENTS.md](apps/admin/AGENTS.md): админка
- [apps/site/AGENTS.md](apps/site/AGENTS.md): публичный Astro сайт
- [packages/contracts/AGENTS.md](packages/contracts/AGENTS.md): Zod контракты API
