# Демо данные (вымышленные)

Только для `APP_ENV=local` или `APP_ENV=staging` (**явно** в env; пустое значение отклоняется). На production скрипт отказывается писать. Hosts с `production` / типичными cloud RDS-суффиксами тоже отклоняются (см. `guards.ts`).

## Команда

```bash
pnpm --filter @lcc/server seed:demo
```

Идемпотентный повтор по зарезервированным `telegram_id` и названиям демо-площадок/событий. Перед запуском: migrate на целевой БД. На staging отключите живой `TELEGRAM_BOT_TOKEN` / webhook на время сида (или используйте отдельный бот), иначе outbox может слать в Telegram.

## Набор данных

| Сущность         | Содержание                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Люди             | 12 пользователей, `telegram_id` `9000000001`–`9000000012`, вымышленные русские ФИО из allowlist сида                      |
| Роли             | 1 superadmin, 1 admin, 1 organizer (на событии), остальные члены                                                          |
| Статусы членства | `active`, `suspended`, `terminated`                                                                                       |
| Кандидат         | `9000000012` — только пользователь без членства (invite/application цепочка не сидится; для UC01 используйте A05 вручную) |
| Площадки         | 3 вымышленные площадки Москвы, без фото (cover = null)                                                                    |
| Мероприятия      | draft, published upcoming, completed; у completed — рейтинговый турнир через модуль `rating`                              |

Имена и фото со скриншотов `docs/design/references/` **запрещены**. Опциональный gitignored denylist: `docs/design/references/.name-denylist` (по строке на имя) усиливает `pnpm handoff:hygiene`.

## Вход как демо пользователь

Только на **local** (`APP_ENV=local` + `DEV_SESSION_ISSUER=1`). На staging/production issuer запрещён env-валидацией; Caddy staging отвечает 404 на `/v1/dev/*`.

```http
POST /v1/dev/sessions
Content-Type: application/json

{ "telegramId": 9000000001, "client": "admin" }
```

**Предупреждение:** эндпоинт публичный и выдаёт сессию по любому `telegramId` (admin — с MFA marked verified). Не публикуйте local порты в LAN; compose bind на `127.0.0.1`.

Клиенты: `miniapp` | `pwa` | `admin`. Рекомендуемый superadmin для демо: `9000000001` (в `SUPERADMIN_TELEGRAM_IDS`).

## Очистка

Снести volume БД staging/local и снова `db:migrate`. Seed не удаляет выборочно.

## Гигиена имён

`pnpm handoff:hygiene` — allowlist сида, ссылки index, dump/secrets smell, опциональный denylist.
