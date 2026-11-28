# Журнал пробного подъёма (dry-run)

Исполнитель dry-run **не** должен быть автором пакета handoff. Цель: подтвердить «заказчик поднимает с нуля».

| Поле                  | Значение                                                               |
| --------------------- | ---------------------------------------------------------------------- |
| Дата                  | 2026-11-29                                                             |
| Автор handoff         | команда разработки LCC (репо / агент)                                  |
| Исполнитель (человек) | **ожидает подтверждения** — Nazir93 (владелец репо, ≠ автора handoff)  |
| Прокси / supporting   | Cursor agent (не зачёт AC-1 без тика ниже)                             |
| Коммит / tag          | `77a0e57` on `feat/customer-handoff`                                   |
| ОС                    | Windows 10                                                             |
| Следовал              | [run-local.md](./run-local.md), [pilot-runbook.md](./pilot-runbook.md) |

## Обязательные шаги (AC-1)

- [x] Чистый клон / worktree — supporting: `git worktree` + текущий репо
- [x] `pnpm install` — supporting exit 0
- [x] `.env` из `.env.example`
- [x] `db:migrate` на **пустой** volume Postgres — container `lcc-dryrun-pg` `:5434`; 32 tables; `business_rules=18`; `users=0` (без демо)
- [x] Health: `/ready` `/healthz` → 200; `/live` → 200 (compose healthy)
- [x] `pnpm contracts:openapi` clean (2026-11-29)
- [x] `pnpm handoff:hygiene` exit 0 (2026-11-29)
- [ ] Reviewer tick: исполнитель-человек ≠ автор handoff — **напиши в чат: «dry-run ок»**

## Опционально

- [x] `pnpm dev:up` / compose local поднят (api/web/admin/site healthy)
- [x] `seed:demo` + вход DEV_SESSION (`client=admin` → `/v1/admin/session` 200; `client=miniapp` → `/v1/me` 200)
- [ ] Вход superadmin через Telegram Login / живой бот (нужен `TELEGRAM_BOT_TOKEN`)

## Результат

| Итог       | значение                                                                                        |
| ---------- | ----------------------------------------------------------------------------------------------- |
| Итог AC-1  | **fail (blockers)** — ждём явный тик человека-исполнителя в чате                                |
| Supporting | install, OpenAPI, hygiene, health, empty-volume migrate, local compose, DEV_SESSION seed login  |
| Блокеры    | тик dry-run; Q01/Q33 для акта; staging matrix/k6 (конкретный провайдер Q17)                     |
| Замечания  | Worktree dry-run: `C:\Users\admin\Desktop\CHESS_MINI_APP_dryrun`; local demo на `:5173`/`:5174` |
