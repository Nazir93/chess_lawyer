# Схема БД, миграции и OpenAPI

## Миграции

- Каталог: `apps/server/drizzle/`
- Политика: **только вперёд** (forward-only), см. [спека 0002](../specs/0002-data-model/index.md)
- Local: `pnpm --filter @lcc/server db:migrate`
- Deploy: `infra/scripts/migrate.sh` (advisory lock внутри `migrate.ts`)

## Пустая система (копия)

Артефакт сдачи «копия пустой системы» = **доказательство migrate на пустом Postgres**:

1. Поднять пустой volume Postgres.
2. Выполнить migrate.
3. Убедиться, что есть только схема + BR/privacy seed (без демо людей и мероприятий).

Отдельный `pg_dump` в пакет **не** коммитится (дрейф со схемой). Production dump в handoff запрещён.

## OpenAPI

- Файл: `packages/contracts/openapi.json`
- Регенерация: `pnpm contracts:openapi` (exit 0, без diff)
- Источник истины: Zod в `packages/contracts`; маршруты HTTP описываются контрактами. Дрейф ловит CI.

Проверка структурной валидности: тест `packages/contracts/src/openapi-stub.test.ts`.

## Связанное

- [run-local.md](./run-local.md)
- [demo-data.md](./demo-data.md)
