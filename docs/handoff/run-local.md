# Локальный запуск пустой системы

Цель: с чистого клона поднять API, worker, web, admin и site без демо данных.

## Требования

- Node.js ≥ 24, pnpm (см. root `package.json` `packageManager`)
- Docker Desktop / Compose
- Скопировать `.env.example` → `.env` и заполнить обязательные поля

## Bootstrap суперадмина

В `.env` задайте:

```bash
SUPERADMIN_TELEGRAM_IDS=<ваш_telegram_id>
TELEGRAM_BOT_TOKEN=...
TELEGRAM_BOT_USERNAME=...
```

При первом входе пользователя с этим `telegram_id` выдаётся роль `superadmin`. Без этого списка закрытая админка недоступна на пустой БД.

## Команды

```bash
pnpm install
pnpm dev:up
# миграции входят в подъём api; вручную:
pnpm --filter @lcc/server db:migrate
```

Пустая БД после migrate содержит только схему, BR01–BR18 и privacy seed. Демо людей нет.

## Проверка

- API health: `GET /api/healthz` (или `/live` / `/ready`)
- Web / admin / site — порты из `infra/compose/compose.local.yml`
- Секреты не коммитить; layout — `docs/ops/secrets.md`

## Дальше

- Демо данные: [demo-data.md](./demo-data.md)
- Выкат: [deploy.md](./deploy.md)
- Схема: [schema.md](./schema.md)
