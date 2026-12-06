# Чек лист приёмки (ТЗ §17)

**Staging evidence 2026-12-06 UTC** · `https://app.85-198-87-91.sslip.io` · commit/images `6f7fe09` / `lcc/*:sslip` redeploy · fictional `seed:demo` only.

## Автотесты (наличие / зелёный CI)

- [x] Правила доступа по матрице 3.2 — covered in repo unit/integration; staging smoke: suspended denied home
- [x] Все переходы статусов 3.3 — covered in repo tests (not re-run full suite on VPS this pass)
- [x] Бизнес правила **BR01–BR18** — settings seeded; repo tests
- [x] Расчёт рейтинга на проверочных примерах — repo + staging standings showed rating/Δ after seed
- [ ] Конкурентная запись (UC02) — blocked on VPS load (DEF-001 throttle)
- [ ] Лист ожидания (UC03) — pending staging scenario
- [x] Проверка подписи Telegram (Mini App initData и Telegram Login) — Mini App initData verified on staging; Login Widget pending device

## Ручная матрица устройств

- [ ] Telegram iOS
- [ ] Telegram Android
- [ ] Telegram Desktop
- [ ] Установленная PWA iOS
- [ ] Установленная PWA Android
- [x] Особенности платформ задокументированы → [docs/ops/client-matrix.md](../ops/client-matrix.md) (partial; device cells open)

## Нагрузка

- [ ] NFR02 / NFR13 на стенде — partial: 25 VU smoke recorded; full 100/200 blocked (DEF-001)
- [ ] Сценарий пиковой записи — blocked (DEF-001)
- [x] Результаты → [docs/ops/load-results.md](../ops/load-results.md)

## Безопасность (§17)

- [x] Чужие идентификаторы в запросах отклоняются — repo tests; staging unauth `/v1/me` → 401
- [ ] Истёкшие сессии не принимают — pending dedicated case
- [x] Приостановленный член не проходит в закрытое — `/v1/home` → 403
- [ ] Перебор invite-кодов блокируется (BR03) — pending
- [ ] Кэш PWA после выхода не отдаёт закрытые API/ПДн — pending device
- [x] Rate limit на чувствительных эндпоинтах — observed 429 under k6 (120/min); load override missing (DEF-001)
- [x] Нет секретов в клиенте и логах — web bundle has no bot token; DEV_SESSION off
- [x] OWASP ASVS L2 для API и админки → [docs/security/asvs-l2.md](../security/asvs-l2.md) (living checklist; not re-audited this pass)

## Акт

- [x] Тестовый стенд доступен заказчику — sslip URLs live (app/admin/site 200)
- [ ] UC чек лист заполнен → [uc-checklist.md](./uc-checklist.md) (partial API smoke)
- [x] Журнал дефектов: нет открытых critical/high → [defects.md](./defects.md) (open: medium only)
