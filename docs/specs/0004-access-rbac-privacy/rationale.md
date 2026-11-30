# 0004 Rationale: Доступ, роли и защита ПДн

## Context

Клуб закрытый, ПДн по 152-ФЗ, матрица прав ТЗ 3.2 обязана жить на сервере. Спеки 0001 и 0002 уже выбрали Nest auth/authorization, сессии в Postgres, роли с scope, consents, audit_logs. Без каркаса access каждый срез будет городить свои проверки. Q01 (оператор ПДн) ещё open у заказчика: нельзя выдумывать юрлицо, но можно строить механизм согласий с заглушкой.

## Options considered

### Option 1: Каркас RBAC + session + throttle + audit + consents + ASVS list (без полного входа)

**Pros**: Разблокирует срезы; testable matrix; честно про Q01.  
**Cons**: Вход E2E позже.

### Option 2: Склеить с полным Mini App auth в одной фиче

**Pros**: Один толстый кусок.  
**Cons**: Смешивает concerns; дольше до любого закрытого API.

### Option 3: Только документ матрицы

**Pros**: Быстро на бумаге.  
**Cons**: Не выполняет Done when фичи 5.

## Rationale

Option 1. Совпадает со scope Done when и с разделением фич 6/7/29. Principal из БД на каждый запрос — требование 0001 (приостановка сразу). Organizer scoped — Q11/Q24. Throttler в Valkey — несколько инстансов API. ASVS checklist заводим сейчас, закрываем базовое, остальное трекаем по фичам.

## Cross check (2026-11-26)

Другая модель нашла пробелы источников (precedence принципала, граница auth/access, BR03 fail-counters, схемы `/v1/me` и consent, erasure stub, ASVS version, depcruise read exception). Закрыты в `index.md` явными правилами и пометками Assumed. Вердикт после правок: готово к Accept / `/develop`.

## References

**Project sources**:

- `docs/product/tz.md` §3.2, §3.3, §15, BR03–BR07, BR14, BR16
- `docs/product/open-questions.md` Q01, Q02, Q11, Q24, Q16
- `docs/specs/0001-stack-and-architecture/index.md` auth/access/audit, cookies, module map
- `docs/specs/0002-data-model/index.md` roles, sessions, consents, audit, erasure
- `docs/design/references/findings.md` (полный пересмотр скринов; stage 2 UX вне этой спеки)
- OWASP ASVS 4.0.3 Level 2 (checklist seed; no URL fetch at write time)
