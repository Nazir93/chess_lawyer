# Rationale: 0034 Live «Сейчас» empty и face to face часы

## Context

Заказчик на живых турнирах VibeChess проверил встроенные face to face часы и считает их сильной причиной ходить на встречи. Рефы 39–42 показывают вкладки «Сейчас» и «Часы», empty live и тренажёры. ТЗ §9 запрещает онлайн партии и движок в MVP; §20 выносит онлайн сервер и смежное в развитие. Карта дизайна и README референсов фиксируют: наша навигация остаётся Главная / События / Рейтинг / Профиль; вкладки «Сейчас» и «Часы» не переносим. Scope feature 35 (Stage 2) enrolled после пилота.

Без решения `/develop` либо скопирует чужой пятивкладочный IA и серверный log партий, либо сделает «таймер в уголке», который не даёт UX «телефон между игроками».

## Options considered

### Option 1: Client clock + Home Now empty (chosen)

Часы и empty «Сейчас» только в Mini App/PWA. Соперник из каталога для подписи. Нет API партии.

**Pros**: Быстрый Tracer Bullet; совпадает с запретом онлайн партий в ТЗ; не ломает 4 вкладки; рейтинг не загрязняется.

**Cons**: Empty Now без live стола; нет истории флагов с часов в итогах вечера (реф 06 текст).

### Option 2: Clock as fifth bottom tab

Как у рефа 42.

**Pros**: Один в один пиксельный IA референса.

**Cons**: Прямо противоречит канону навигации в `docs/design/references/README.md` и screen map; вытесняет место MVP вкладок.

### Option 3: Server backed casual games from clock

Каждая партия → API → опционально рейтинг.

**Pros**: История и «часы записали ходы» из рефа 06.

**Cons**: Новые таблицы, RBAC, аудит, конфликт с «свободные партии» в tournaments (0025); раздувает срез; ТЗ не требует часов как источника рейтинга.

### Option 4: Full 39–42 including trainers

**Pros**: Полный кадр рефа 39.

**Cons**: Тренажёры — отдельный продукт (движок/контент задач); вне приоритета заказчика по часам; размывает Stage 2.

## Rationale

Выбран Option 1. Реф 42 задаёт UX часов (два поля, flip, пауза, контроль, соперник), а не обязательность вкладки. Реф 39 даёт copy empty state; блок тренажёров отрезаем. Home секция сохраняет 4 вкладки из ТЗ S06 и README. Client domain с `performance.now()` достаточен для очной партии; сервер остаётся источником истины только для турниров и LCC Rating (0001, 0026). Catalog 0021 уже отдаёт членов для picker без нового API.

## References

- `docs/product/tz.md` §9 (нет онлайн партий в MVP), §20 (вне MVP / этап 2)
- `docs/design/references/39-now-tab-empty-trainers.jpg`
- `docs/design/references/42-chess-clock.jpg`
- `docs/design/references/findings.md` (этап 2, face to face model)
- `docs/design/references/README.md` (навигация: без вкладок Сейчас/Часы)
- `docs/design/screen-map.md` (компоненты часов / Live)
- Specs: 0010 membership home, 0021 members catalog, 0025 tournaments results, 0026 lcc rating
