# 0010 Rationale: Членство и главная

## Context

Фича 9 оставляет approve без строки в `memberships`, поэтому одобренный кандидат остаётся без номера и без S06. UC01 и Done when фичи 10 требуют атомарную выдачу номера (BR13, Q13 decided default `LCC-0001`) и минимальную главную с пустыми блоками под следующие срезы. Таблицы и sequence уже есть (0002); модуль `membership` пустой. Нужно закрыть окно «approved без membership» без расползания в рейтинг, мероприятия и уведомления.

## Options considered

### Option 1: Grant inside applications.approve txn via membership public API (chosen)

Applications calls `membership.grantOnApprove` in the same transition transaction.

**Pros**: атомарность Done when; нет окна без номера; dep map already allows applications→membership; один путь UC01.

**Cons**: applications знает о membership; тесты approve толще.

### Option 2: Outbox consumer creates membership asynchronously

Approve only writes outbox; worker inserts membership.

**Pros**: слабее связь модулей в HTTP path.

**Cons**: не атомарно; кандидат может увидеть approved без me.member; сложнее идемпотентность и UX S05→S06.

### Option 3: Separate admin «выдать членство» after approve

Двухшаговое решение.

**Pros**: явное действие.

**Cons**: расходится с ТЗ UC01 и Done when; лишний клик; риск забыть второй шаг.

## Rationale

Выбран Option 1: совпадает с атомарным требованием scope и с follow up 0009. Номер через существующий `membership_number_seq` + `formatMembershipNumber` и BR13 из settings. Профиль сидируется через profiles (display name для приветствия), без записи в `member_ratings` (владелец rating; пустой блок на S06 честен до фич 22/23). Home DTO со stub секциями держит Tracer Bullet: каркас навигации и статуса сейчас, данные позже. A04 read only, чтобы не тянуть фичу 20.

Карта 0001 дополняется `applications→profiles` (факт 0009) и `membership→profiles` для ensure. Цикла нет: membership не импортирует applications.

## References

- ТЗ 1.1: §3.2–3.3, S06, A04, UC01, BR13
- `docs/product/open-questions.md` Q13
- `docs/design/screen-map.md` S06, A04
- Specs: 0002 data model, 0009 candidate application (approve without membership), 0004 access principal
- Code: `apps/server/src/db/membership-number.ts`, `db/schema/membership.ts`
