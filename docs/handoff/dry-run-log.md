# Журнал пробного подъёма (dry-run)

Исполнитель dry-run **не** должен быть автором пакета handoff. Цель: подтвердить «заказчик поднимает с нуля».

| Поле         | Значение                                                      |
| ------------ | ------------------------------------------------------------- |
| Дата         | 2026-11-28                                                    |
| Исполнитель  | Cursor agent (прокси; **нужен повтор человеком вне авторов**) |
| Коммит / tag | `a57b824` (`feat/customer-handoff`)                           |
| ОС           | Windows 10 (worktree)                                         |
| Следовал     | [run-local.md](./run-local.md)                                |

## Шаги

- [x] Чистый клон / worktree — `git worktree add … HEAD` → detached `a57b824`
- [x] `pnpm install` — exit 0 в worktree
- [x] `.env` из `.env.example` без секретов из чужих стендов
- [ ] `pnpm dev:up` (полный подъём в worktree) — **не гоняли**: порты заняты уже работающим local compose (~28h uptime); см. замечания
- [ ] `db:migrate` на **пустой** БД — не изолировали новый volume в этом прогоне
- [x] Health OK — после rebuild api: `GET /live` → 200; `GET /ready` → 200; `GET /healthz` → 200 (пустой body)
- [ ] Вход superadmin через `SUPERADMIN_TELEGRAM_IDS` — на стенде `DEV_SESSION_ISSUER` выключен (403); живой Telegram Login не прогоняли
- [x] OpenAPI: `pnpm contracts:openapi` без diff (worktree)
- [x] `pnpm handoff:hygiene` exit 0 (worktree)
- [ ] (Опционально) `seed:demo` на local и вход через DEV_SESSION — ранее на основном дереве seed проходил; в этом dry-run не повторяли

## Результат

| Итог      | pass / fail                                                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Итог      | **partial pass** — install + OpenAPI + hygiene + live/ready                                                                                             |
| Блокеры   | Полный empty-volume migrate + rebuild api под HEAD; независимый человек-исполнитель; Telegram Login / DEV_SESSION; staging k6 и device matrix (Q17)     |
| Замечания | Worktree: `C:\Users\admin\Desktop\CHESS_MINI_APP_dryrun`. Client matrix и load-results остаются пустыми до staging/устройств. Пилот блокирован Q01/Q33. |
