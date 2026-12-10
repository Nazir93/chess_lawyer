# Журнал пробного подъёма (dry-run)

Исполнитель dry-run **не** должен быть автором пакета handoff. Цель: подтвердить «заказчик поднимает с нуля».

| Поле                  | Значение                                                               |
| --------------------- | ---------------------------------------------------------------------- |
| Дата                  | 2026-11-29                                                             |
| Автор handoff         | команда разработки LCC (репо / агент)                                  |
| Исполнитель (человек) | Nazir93 (владелец репо, ≠ автора handoff)                              |
| Прокси / supporting   | Cursor agent (supporting evidence ниже)                                |
| Коммит / tag          | `51f3754` on `feat/customer-handoff`                                   |
| ОС                    | Windows 10                                                             |
| Следовал              | [run-local.md](./run-local.md), [pilot-runbook.md](./pilot-runbook.md) |

## Обязательные шаги (AC-1)

- [x] Чистый клон / worktree — supporting: `git worktree` + текущий репо
- [x] `pnpm install` — supporting exit 0
- [x] `.env` из `.env.example`
- [x] `db:migrate` на **пустой** volume Postgres — container `lcc-dryrun-pg` `:5434`; 32 tables; `business_rules=18`; `users=0` (без демо)
- [x] Health: `/live` `/ready` `/healthz` → 200
- [x] `pnpm contracts:openapi` clean
- [x] `pnpm handoff:hygiene` exit 0
- [x] Reviewer tick: исполнитель-человек ≠ автор handoff — подтверждено в чате 2026-11-29 («закрываем»; к go-live данным вернёмся позже)

## Опционально

- [x] `pnpm dev:up` / compose local поднят (api/web/admin/site healthy)
- [x] `seed:demo` + вход DEV_SESSION (`client=admin` / `miniapp`)
- [ ] Вход superadmin через Telegram Login / живой бот (нужен `TELEGRAM_BOT_TOKEN`)

## Результат

| Итог       | значение                                                                                                 |
| ---------- | -------------------------------------------------------------------------------------------------------- |
| Итог AC-1  | **pass** — human tick Nazir93 2026-11-29                                                                 |
| Supporting | install, OpenAPI, hygiene, health, empty-volume migrate, local compose, DEV_SESSION                      |
| Отложено   | акт / Q33 ассеты / боевой VPS/S3 / домен — **вернуться**, когда будут данные (Q01 ФИО закрыт 2026-12-10) |
| Замечания  | Worktree: `C:\Users\admin\Desktop\CHESS_MINI_APP_dryrun`; local demo `:5173`/`:5174`/`:4321`             |
