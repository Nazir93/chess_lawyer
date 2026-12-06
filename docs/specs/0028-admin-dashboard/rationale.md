# 0028 Rationale — Дашборд администратора

## Context

Админка уже содержит рабочие разделы (заявки, leads, члены, мероприятия, результаты), но после входа нет единого экрана «что сделать сейчас». ТЗ A02 и §8 требуют сводку и сигналы по зависшим заявкам и новым заявкам интереса. Организатор (Q11) не должен видеть чужие ПДн. Без решения `/develop` либо склеит списки на клиенте (рассинхрон, лишние ПДн), либо размажет счётчики по модулям без единого контракта.

## Options considered

### Option 1: Client-side aggregation from existing list APIs

UI вызывает несколько `GET /v1/admin/…` и считает KPI в браузере.

**Pros**: Нет нового серверного кода фасада.

**Cons**: Легко разъехаться с фильтрами разделов; организатор может получить лишние данные; N round-trips; сложнее 503/consistency.

### Option 2: Facade `GET /v1/admin/dashboard` (chosen)

Модуль `admin` читает узкие API соседних модулей и отдаёт один DTO.

**Pros**: Один контракт; RBAC в одном месте; цифры с сервера; совпадает с паттерном `home` facade.

**Cons**: Admin module depends on many modules (already allowed in 0001); нужно аккуратно не создать циклы.

### Option 3: Materialized snapshot table + worker

**Pros**: Быстрый read при росте.

**Cons**: Рассинхрон с разделами; лишняя infra для club scale; противоречит «цифры совпадают с разделами» без оговорок.

## Rationale

Выбран Option 2: для закрытого клуба live COUNT дешевле и честнее snapshot. BR18 выносит порог 3 суток из кода (ТЗ §8). Organizer-reduced payload закрывает Done when; для этого расширяется admin-client session (иначе AC-4 недостижим при текущем `AdminClientPolicy`). `application_stale` только `submitted` — `needs_info` ждёт кандидата. All-or-nothing 503 проще частичных null; nav остаётся доступен.

## References

None (REFERENCES_LEVEL=none).
