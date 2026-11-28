# 0008 Rationale: Приглашения

## Context

Вступление в клуб только по приглашению (UC01). Без выдачи и активации нельзя открыть путь к заявке. Q12 уже decided (default): именные и групповые. Таблицы `invites` и `invite_redemptions` есть со схемы 0002; модуль `invites` пустой. Нужен сквозной Tracer Bullet: админ выдаёт → кандидат гасит → журнал и ошибки.

## Options considered

### Option 1: Opaque code + hash (chosen)

Случайный URL-safe код, в БД только хэш; deep link `invite_<code>`.

**Pros**: сложно перебрать; совпадает с практикой invite tokens; алфавит безопасен для Telegram startapp.

**Cons**: код нельзя продиктовать по телефону так же легко, как короткий PIN.

### Option 2: Short human codes

6–8 символов Crockford.

**Pros**: удобнее устно.

**Cons**: пространство перебора меньше; сильнее давление на BR03; коллизии при генерации.

### Option 3: Redeem creates draft application now

Погашение сразу пишет `applications` draft.

**Pros**: visitor сразу становится candidate в principal.

**Cons**: смешивает фичи 8 и 9; циклы модулей и преждевременный PII в заявке.

## Rationale

Выбран Option 1 и граница без draft заявки: схема и политики (`invites.activate` для visitor, `invites.issue` для admin) уже готовы; конкуренция закрывается существующим check `used_count <= max_uses` и unique redemption. Короткий код (Option 2) откладываем. Draft заявки (Option 3) оставляем фиче 9 с явным follow-up на policy seam.

`intended_for` как свободная метка: MVP не требует сверки с Telegram id (заказчик default Q12 не требовал привязки), а жёсткий `telegram_id` усложнил бы выдачу с сайта/лида до знакомства.

## References

- ТЗ 1.1: BR01–BR03, S03, A05, UC01, матрица 3.2
- `docs/product/open-questions.md` Q12
- Schema: `apps/server/src/db/schema/invites.ts`
- Specs: 0002 data model, 0004 access, 0005/0006 auth surfaces
