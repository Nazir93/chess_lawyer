# Пакет передачи заказчику (Lawyer Chess Club)

Единая точка входа по разделу 21 ТЗ и NFR09. Эксплуатационные runbook’и не дублируются: см. [docs/ops/](../ops/).

## Содержание

| Документ                                         | Назначение                                    |
| ------------------------------------------------ | --------------------------------------------- |
| [run-local.md](./run-local.md)                   | Пустая система с нуля (local)                 |
| [deploy.md](./deploy.md)                         | Staging / production, ротация ключей          |
| [schema.md](./schema.md)                         | Миграции, пустая БД, OpenAPI                  |
| [demo-data.md](./demo-data.md)                   | Вымышленный seed (local/staging)              |
| [admin-guide.md](./admin-guide.md)               | Суперадмин / админ (A02–A12)                  |
| [organizer-guide.md](./organizer-guide.md)       | Организатор, результаты, S17                  |
| [design.md](./design.md)                         | Дизайн система вместо Figma (MVP)             |
| [third-parties.md](./third-parties.md)           | Сторонние сервисы                             |
| [licenses.md](./licenses.md)                     | Лицензии зависимостей и шрифтов               |
| [dry-run-log.md](./dry-run-log.md)               | Журнал пробного подъёма с нуля                |
| [pilot-runbook.md](./pilot-runbook.md)           | Пилот vs staging acceptance (0033)            |
| [customer-blockers.md](./customer-blockers.md)   | Анкета Q01/Q33/Q17/Q21 для заказчика          |
| [pilot-ask-customer.md](./pilot-ask-customer.md) | Короткий список для акта (что дать заказчику) |

Приёмка: [docs/acceptance/](../acceptance/).

## Ownership checklist (ТЗ §21)

| Актив                            | Владелец  | Статус                                                                      |
| -------------------------------- | --------- | --------------------------------------------------------------------------- |
| Репозиторий в аккаунте заказчика | заказчик  | TODO(customer)                                                              |
| Домен(ы) и DNS                   | заказчик  | `lawyerchess.com` DNS+Caddy на VPS 2026-12-11; BotFather Domain подтвердить |
| Telegram бот и токен             | заказчик  | TODO(customer)                                                              |
| Ключи VAPID                      | заказчик  | после handoff — ротация                                                     |
| S3 / object storage              | заказчик  | TODO(customer) — Q17                                                        |
| age / SOPS ключи                 | заказчик  | после handover — ротация                                                    |
| GlitchTip / Uptime Kuma          | заказчик  | TODO(customer)                                                              |
| Релизный git tag приёмки         | совместно | TODO(customer)                                                              |

## Go-live blockers

| ID  | Статус                      | Блокер                                                                                      |
| --- | --------------------------- | ------------------------------------------------------------------------------------------- |
| Q01 | decided (физлицо; ФИО есть) | Оператор: Асланов Назир Имамудинович                                                        |
| Q33 | partial (2026-12-12)        | Логотип ok; тексты черновик; контакты/канал/Метрика позже                                   |
| Q17 | staging ok; бой ждёт        | Staging VPS `85.198.87.91`; production VPS/S3 ещё нет                                       |
| Q21 | staging ok; бой ждёт        | Канон staging: `lawyerchess.com` / `app.` / `admin.`; бой = отдельный контур когда появится |

Пилот с реальными членами и акт — после хвоста Q33 и production VPS/S3 (Q01 ФИО закрыт 2026-12-10). Staging acceptance на вымышленных данных ведём на `lawyerchess.com`.

**Parked для акта:** Q33 хвост (контакты, канал, Метрика), production S3, device Android / Desktop Mini App / installed PWA, акт. Staging matrix/k6 — можно. Dry-run AC-1 закрыт 2026-11-29.

## Legal / contractual (ТЗ §21)

- **Портфолио:** запрет использования проекта в портфолио исполнителя без отдельного согласия заказчика (условия договора).
- **Гарантия:** 60 дней после подписания акта приёмки; условия поддержки после гарантии — отдельно.
- **Figma:** для MVP передаётся in-repo дизайн система (см. [design.md](./design.md)); это Assumed отклонение от формулировки ТЗ §21, требует подписи заказчика.

## Быстрый старт

1. [run-local.md](./run-local.md) — поднять пустую систему.
2. При необходимости демо: [demo-data.md](./demo-data.md).
3. Staging/production: [deploy.md](./deploy.md).
4. Приёмка: [uc-checklist.md](../acceptance/uc-checklist.md), [qa-checklist.md](../acceptance/qa-checklist.md), [defects.md](../acceptance/defects.md).
