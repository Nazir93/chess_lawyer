# Журнал дефектов приёмки

**Правило акта:** пока открыт хотя бы один дефект **critical** или **high**, акт не подписывается.

## Severity

| Уровень  | Критерий                                                  |
| -------- | --------------------------------------------------------- |
| critical | Обход RBAC, потеря данных, невозможность входа            |
| high     | Ошибка вместимости/денег/рейтинг-протокола или утечка ПДн |
| medium   | Существенный сбой сценария при наличии обхода             |
| low      | Косметика, копирайт, мелкий UX                            |

## Поля записи

| Поле     | Описание                                    |
| -------- | ------------------------------------------- |
| ID       | `DEF-NNN`                                   |
| UC / §17 | напр. `UC02-AC5` или пункт qa-checklist     |
| Severity | critical / high / medium / low              |
| Steps    | шаги воспроизведения                        |
| Evidence | лог, скрин (только демо данные), request id |
| Owner    | ответственный                               |
| Opened   | дата                                        |
| Closed   | дата или пусто                              |
| Status   | open / fixed / wontfix / verified           |

## Реестр

| ID      | UC/§17       | Severity | Steps                                                                                                                                                                             | Evidence                                                                                | Owner | Opened     | Closed     | Status                                                                                        |
| ------- | ------------ | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----- | ---------- | ---------- | --------------------------------------------------------------------------------------------- |
| DEF-001 | §17 нагрузка | medium   | k6 `mixed-reads` с одного IP: после ~120 req/min auth → 429; `THROTTLE_OVERRIDE_HIGH` в compose есть, в коде не читался; load-скрипт бьёт несуществующих telegram id без членства | `/tmp/k6-mixed-reads.txt` on VPS; review 2026-11-28 ops H10; load-results.md 2026-12-06 | eng   | 2026-12-06 | 2026-12-06 | fixed (code: env+ThrottlerModule.forRootAsync; sslip default on; re-verify k6 after redeploy) |
| DEF-002 | UC04 / S08   | medium   | После `seed:demo` completed event есть; `GET /v1/me/events?tab=past` отдаёт `resultsTop`, но `GET /v1/events?tab=past` → `items: []`                                              | API smoke 2026-12-06 on sslip                                                           | eng   | 2026-12-06 | 2026-12-06 | fixed (past = completed OR startAt&lt;now; seed startAt in past + backfill)                   |
