# 0009 Rationale: Заявка кандидата и решение

## Context

После погашения приглашения (0008) путь UC01 требует форму кандидата и решение администратора (S04, S05, A03). Таблицы `applications` / `application_messages` и enum статусов уже есть (0002). Модуль `applications` пустой. Q02 decided (default): один администратор решает, основание отказа обязательно, повтор не раньше 90 дней и только по новому приглашению. Членский номер при одобрении относится к фиче 10; бот уведомления к фиче 11. Нужен сквозной Tracer Bullet без расползания в соседние фичи.

## Options considered

### Option 1: Status only approve, membership later (chosen)

Approve/reject меняют заявку; `memberships` не трогаем.

**Pros**: совпадает с границами scope фич 9 и 10; проще атомарность и откат на этом срезе.

**Cons**: между «одобрена» и номером есть окно без членского доступа.

### Option 2: Approve atomically creates membership now

Один txn: status approved + insert membership + number.

**Pros**: нет окна «одобрен без номера».

**Cons**: смешивает фичи 9 и 10; дублирует Done when фичи 10; сложнее принять спеку членства отдельно.

### Option 3: Redeem already created draft (revisit 0008 Option 3)

Черновик при погашении invite.

**Pros**: visitor сразу candidate.

**Cons**: уже отвергнуто в 0008; PII раньше времени; связывает invites→applications в write path.

## Rationale

Выбран Option 1: спека 9 закрывает форму, переходы 3.3, согласия, A03 и Q02 cooldown, а номер оставляет фиче 10. Create draft после unused redemption закрывает follow-up 0008 без write в invites. Сообщения только от admin в `application_messages` закрывают «без внутренних оценок». Outbox без Telegram SDK сохраняет границу notifications.

Chicken egg writeOwn/candidate: gate create через `canOpenApplication` + unused redemption, затем writeOwn. Дыра «approved → visitor → повторный create» закрыта явно: principal держит `approved` без membership как `candidate`, create запрещён. Unused redemption = invite ещё не стоит в `applications.invite_id` у этого user (и после withdraw нужен новый invite). Чтение чужих таблиц только через публичные API invites/profiles (depcruise).

## References

- ТЗ 1.1: §3.2–3.3, S04, S05, A03, UC01, матрица уведомлений §8
- `docs/product/open-questions.md` Q02
- Schema: `apps/server/src/db/schema/applications.ts`
- Specs: 0002 data model, 0004 access (reapplyCooldownDays), 0008 invites (redemption gate)
