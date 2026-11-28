# Журнал пробного подъёма (dry-run)

Исполнитель dry-run **не** должен быть автором пакета handoff. Цель: подтвердить «заказчик поднимает с нуля».

| Поле         | Значение                       |
| ------------ | ------------------------------ |
| Дата         |                                |
| Исполнитель  |                                |
| Коммит / tag |                                |
| ОС           |                                |
| Следовал     | [run-local.md](./run-local.md) |

## Шаги

- [ ] Чистый клон / worktree
- [ ] `pnpm install`
- [ ] `.env` из `.env.example` без секретов из чужих стендов
- [ ] `pnpm dev:up` (или эквивалент)
- [ ] `db:migrate` на пустой БД
- [ ] Health OK
- [ ] Вход superadmin через `SUPERADMIN_TELEGRAM_IDS`
- [ ] OpenAPI: `pnpm contracts:openapi` без diff
- [ ] (Опционально) `seed:demo` на local и вход через DEV_SESSION

## Результат

| Итог      | pass / fail |
| --------- | ----------- |
| Блокеры   |             |
| Замечания |             |
