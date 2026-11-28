# Сторонние сервисы

Источник: `apps/server/src/env.ts`, Compose, спека 0001. Владелец после handoff — **заказчик**.

| Сервис                                | Назначение                              | ПДн / трансграничность (ТЗ §19) | Владелец                  |
| ------------------------------------- | --------------------------------------- | ------------------------------- | ------------------------- |
| Telegram Bot API                      | Бот, webhook, уведомления               | Да (telegram_id, сообщения)     | заказчик                  |
| Telegram Login / initData             | Вход Mini App / PWA / admin             | Да (подпись Telegram)           | заказчик                  |
| Telegram Mini App host                | Оболочка клиента                        | Да                              | Telegram / заказчик (бот) |
| PostgreSQL 17                         | Основное хранилище                      | Да                              | заказчик (VPS)            |
| Valkey                                | Сессии throttle, очереди BullMQ, replay | Сессионные/технические          | заказчик                  |
| S3-compatible storage                 | Файлы (3 роли/бакета)                   | Возможны фото профиля/площадок  | TODO(customer) Q17        |
| Caddy                                 | TLS, reverse proxy                      | Логи доступа                    | заказчик                  |
| Docker / VPS / registrar              | Хостинг, домены                         | Инфра                           | TODO(customer) Q17/Q21    |
| SOPS + age                            | Секреты в git layout                    | Секреты (не ПДн членов)         | заказчик                  |
| GlitchTip                             | Ошибки API (server DSN)                 | Возможны PII в стеках — редact  | заказчик                  |
| Uptime Kuma                           | Аптайм `/api/healthz`                   | Нет ПДн                         | заказчик                  |
| Web Push (VAPID)                      | PWA push                                | Подписки push                   | заказчик                  |
| FCM / APNs / Mozilla (релеи браузера) | Доставка Web Push                       | Зависит от браузера/ОС          | провайдеры платформ       |
| Yandex SmartCaptcha (опц.)            | Public leads                            | IP / токен                      | заказчик (ключ)           |
| Yandex Metrika (опц.)                 | Аналитика сайта                         | Возможны cookie/IP              | TODO(customer)            |
| Map / geocode URL                     | Ссылки на карты площадок                | Адрес площадки                  | по выбранному URL         |

Конкретные аккаунты и договоры — `TODO(customer)`. Оценка трансграничной передачи ПДн до запуска — на стороне заказчика (ТЗ §19).
