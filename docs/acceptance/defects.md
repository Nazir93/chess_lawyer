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

| ID      | UC/§17       | Severity | Steps                                                                                                                                                                             | Evidence                                                             | Owner | Opened     | Closed     | Status                                                                                                                                |
| ------- | ------------ | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ----- | ---------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| DEF-001 | §17 нагрузка | medium   | k6 `mixed-reads` с одного IP: после ~120 req/min auth → 429; `THROTTLE_OVERRIDE_HIGH` в compose есть, в коде не читался; load-скрипт бьёт несуществующих telegram id без членства | `/tmp/k6-mixed-100.txt` on VPS; load-results.md 2026-12-06 re-verify | eng   | 2026-12-06 | 2026-12-06 | verified fixed (`9c4e32f` redeploy; 100 VU 0×429; 9 VU 100% checks)                                                                   |
| DEF-002 | UC04 / S08   | medium   | После `seed:demo` completed event есть; `GET /v1/me/events?tab=past` отдаёт `resultsTop`, но `GET /v1/events?tab=past` → `items: []`                                              | API smoke 2026-12-06 post-redeploy                                   | eng   | 2026-12-06 | 2026-12-06 | verified fixed (`GET /v1/events?tab=past` → 1 item + resultsTop=2)                                                                    |
| DEF-003 | W01 site     | medium   | `lawyerchess.com` отдавал HTML с `localhost:4321` / `localhost:3001` / `localhost:5173` и пустым `t.me/` — образ `lcc/site:sslip` собран без `PUBLIC_*`                           | curl site HTML 2026-12-14 before rebuild                             | eng   | 2026-12-14 | 2026-12-14 | verified fixed (rebuild with `PUBLIC_SITE_ORIGIN`/`PUBLIC_API_BASE`/`PUBLIC_TELEGRAM_BOT_USERNAME`; canonical + API + `@Code1618bot`) |
