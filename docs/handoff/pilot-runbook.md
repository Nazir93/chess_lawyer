# Runbook пилота и приёмки (спека 0033)

Разделяем два режима:

| Режим                  | Данные                         | Когда                                                             |
| ---------------------- | ------------------------------ | ----------------------------------------------------------------- |
| **Staging acceptance** | только вымышленные (seed:demo) | можно до ответа Q01                                               |
| **Пилот / акт**        | согласованные реальные члены   | **только после** Q01 (и контент сайта Q33 для публичного индекса) |

## Блокеры акта

См. [index.md](./index.md) Go-live. Акт не подписываем, пока Q33 `open` (ассеты) или ownership с `TODO(customer)` (боевой домен/S3, GlitchTip, release tag). Q01 ФИО закрыт: Асланов Назир Имамудинович (2026-12-10). Staging sslip (`85.198.87.91`) уже поднят: matrix/k6 можно вести на вымышленных данных (см. `docs/ops/*`, `docs/acceptance/*`). SSH: Host `lcc-staging` / ключ `~/.ssh/id_ed25519_lcc`. Auth API smoke: `infra/scripts/staging-uc-smoke.mjs` внутри api-контейнера (токен не выносить с VPS); 2026-12-10 → 12/12 pass.

## Auth на staging (AC-6)

1. Отдельный **staging** bot token (не production).
2. `DEV_SESSION_ISSUER` **запрещён** вне `APP_ENV=local` (env + boot refuse; Caddy staging отвечает 404 на `/v1/dev/*`).
3. Device matrix и UC на staging — через Telegram Login на staging bot (не DEV_SESSION).

## Dry-run (AC-1)

1. Исполнитель — **человек**, не автор handoff (поля в [dry-run-log.md](./dry-run-log.md)).
2. Обязательные шаги: чистый clone/worktree, `pnpm install`, `.env` из example, migrate на **пустой** DB, health `live`+`ready`+`healthz`, `pnpm contracts:openapi`, `pnpm handoff:hygiene`.
3. Прогон агента — только supporting evidence, не зачёт AC-1.

## Acceptance (AC-2)

- Заполняйте [uc-checklist.md](../acceptance/uc-checklist.md) и [qa-checklist.md](../acceptance/qa-checklist.md) на staging; в шапке: commit/tag + дата UTC.
- [defects.md](../acceptance/defects.md): к акту нет `open` critical/high; закрытие = `verified` или `wontfix`.

## Ops evidence (AC-3)

- [client-matrix.md](../ops/client-matrix.md): минимум Telegram iOS / Android / Desktop + PWA iOS / Android installed. Пустая обязательная строка → акт blocked.
- [load-results.md](../ops/load-results.md): mixed-reads (NFR02), register-peak, concurrent-200 (NFR13) **или** явно blocked. Без выдуманных цифр.
- Restore drill: актуальный лог или blocked.

## Q33 / сайт (AC-7)

Пока Q33 open: публичный сайт на черновиках, **без** публикации в индекс (NFR15). Не включать indexing до контента заказчика.

## Метрики пилота ТЗ §1 (AC-8)

KPI «80% вошли / 3 тапа / 5 минут» — **вне** repo acceptance этой фичи; считать снаружи при желании заказчика.

## После акта

Ротация ключей: [deploy.md](./deploy.md). Этап 2 — Deferred в `docs/scope/index.md`.
