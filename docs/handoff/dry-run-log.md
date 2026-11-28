# Журнал пробного подъёма (dry-run)

Исполнитель dry-run **не** должен быть автором пакета handoff. Цель: подтвердить «заказчик поднимает с нуля».

| Поле                  | Значение                                                               |
| --------------------- | ---------------------------------------------------------------------- |
| Дата                  | 2026-11-28                                                             |
| Автор handoff         | команда разработки LCC (репо)                                          |
| Исполнитель (человек) | **TBD — нужен человек ≠ автора**                                       |
| Прокси / supporting   | Cursor agent worktree (не зачёт AC-1)                                  |
| Коммит / tag          | `a57b824` / later commits on `feat/customer-handoff`                   |
| ОС                    | Windows 10 (worktree)                                                  |
| Следовал              | [run-local.md](./run-local.md), [pilot-runbook.md](./pilot-runbook.md) |

## Обязательные шаги (AC-1)

- [x] Чистый клон / worktree — supporting: `git worktree add … HEAD`
- [x] `pnpm install` — supporting exit 0
- [x] `.env` из `.env.example`
- [x] `db:migrate` на **пустой** volume Postgres — container `lcc-dryrun-pg` `:5434`; 32 tables; `business_rules=18`; `users=0` (без демо)
- [x] Health: `/live` `/ready` `/healthz` → 200 (после rebuild api)
- [x] `pnpm contracts:openapi` clean
- [x] `pnpm handoff:hygiene` exit 0
- [ ] Reviewer tick: исполнитель-человек ≠ автор handoff

## Опционально

- [ ] `pnpm dev:up` с нуля в изолированном окружении
- [ ] `seed:demo` + вход (staging bot или DEV_SESSION за VPN)
- [ ] Вход superadmin через Telegram Login / `SUPERADMIN_TELEGRAM_IDS`

## Результат

| Итог       | значение                                                                         |
| ---------- | -------------------------------------------------------------------------------- |
| Итог AC-1  | **fail (blockers)** — нет человека-исполнителя; нет empty-volume migrate         |
| Supporting | install, OpenAPI, hygiene, health после rebuild                                  |
| Блокеры    | независимый человек; empty DB migrate; Q01/Q33 для акта; staging matrix/k6 (Q17) |
| Замечания  | Worktree: `C:\Users\admin\Desktop\CHESS_MINI_APP_dryrun`                         |
