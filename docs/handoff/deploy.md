# Развёртывание staging и production

Канонические скрипты и runbook’и живут в `infra/scripts/` и `docs/ops/`. Здесь — карта для заказчика.

## Скрипты

| Шаг                       | Команда / файл                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------- |
| Миграции (deploy)         | `infra/scripts/migrate.sh`                                                          |
| Выкат образов по digest   | `infra/scripts/deploy.sh`                                                           |
| Staging: пересборка сайта | `infra/scripts/rebuild-staging-site.sh` (PUBLIC_* bake-in; без localhost — DEF-003) |
| Секреты                   | [docs/ops/secrets.md](../ops/secrets.md)                                            |
| Доступы / least privilege | [docs/ops/access.md](../ops/access.md)                                              |
| Бэкап / restore           | [docs/ops/restore.md](../ops/restore.md)                                            |
| Мониторинг                | [docs/ops/monitoring.md](../ops/monitoring.md)                                      |

Compose: `infra/compose/compose.staging.yml`, `compose.production.yml`. Caddy: `infra/caddy/`.

## Staging vs production

- `APP_ENV=staging` | `production`
- На production запрещены `DEV_SESSION_ISSUER` и `seed:demo`
- Digest pin образов; rollback — предыдущий digest (см. deploy script)

## Post-handover ротация

### Смена бота (тест → бой)

1. BotFather: Domain = `app.lawyerchess.com`, Menu Button = `https://app.lawyerchess.com`.
2. В staging/production env: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`.
3. Пересобрать `web` с `VITE_TELEGRAM_BOT_USERNAME` и сайт (`rebuild-staging-site.sh`).
4. `setWebhook` на `https://app.lawyerchess.com/v1/telegram/webhook` (секрет из env).
5. Проверить Login Widget на `app.lawyerchess.com` и `/start` у нового бота.
6. Старый тестовый токен отозвать в BotFather.

После передачи репозитория и доступов заказчику рекомендуется ротация:

1. `TELEGRAM_BOT_TOKEN`
2. VAPID public/private
3. S3 access/secret keys
4. age / SOPS ключи (`infra/secrets`)
5. MFA encryption / invite pepper / card QR secret

Фиксируйте факт ротации в своём журнале доступов (шаблон полей — `docs/ops/access.md`).

## Домены и провайдер

- Q21 / Q17: конкретные домены и облако — `TODO(customer)`
- Пока стоят плейсхолдеры, скрипты портативны через env

## Связанное

- Пустая система: [run-local.md](./run-local.md), [schema.md](./schema.md)
- Ownership: [index.md](./index.md)
