# Чек лист приёмки (ТЗ §17)

**Staging evidence 2026-12-06 UTC (evening re-smoke)** · `https://app.85-198-87-91.sslip.io` · `lcc/api:sslip` + `lcc/web:sslip` (trainers `de26e8d`) · fictional `seed:demo` only.

**Re-smoke 2026-12-10:** стенд жив; API smoke **20/20** (deadline/capacity/waitlist/offer/expire→next). Незакрыто: bot Telegram observe (demo chat not found), Android/Desktop/PWA devices.

## Автотесты (наличие / зелёный CI)

- [x] Правила доступа по матрице 3.2 — covered in repo unit/integration; staging smoke: suspended denied home
- [x] Все переходы статусов 3.3 — covered in repo tests (not re-run full suite on VPS this pass)
- [x] Бизнес правила **BR01–BR18** — settings seeded; repo tests
- [x] Расчёт рейтинга на проверочных примерах — repo + staging standings showed rating/Δ after seed
- [x] Конкурентная запись (UC02) — register-peak 12 VU ran on published demo event after DEF-001 fix (capacity assert still manual)
- [x] Лист ожидания (UC03) — re-smoke 2026-12-10: waitlisted → offered → expire → next offered
- [x] Проверка подписи Telegram (Mini App initData и Telegram Login) — Mini App initData verified on staging; Login Widget pending device

## Ручная матрица устройств

- [x] Telegram iOS — ok 2026-12-06 (client-matrix; Nazir LCC-0012)
- [ ] Telegram Android — needs phone
- [ ] Telegram Desktop Mini App — pending (Telegram Desktop client)
- [x] Desktop browser / PWA shell — ok 2026-12-12 (handoff; LCC-0013; home + register + rating + profile)
- [ ] Установленная PWA iOS — pending device
- [ ] Установленная PWA Android — pending device
- [x] Особенности платформ задокументированы → [docs/ops/client-matrix.md](../ops/client-matrix.md) (partial; Android / Telegram Desktop / installed PWA still open)

## Нагрузка

- [x] NFR02 на стенде — 100 VU mixed-reads 0×429, p95 156 ms after DEF-001; NFR13 200 VU still hits override ceiling on one IP (documented)
- [x] Сценарий пиковой записи — register-peak 12 VU / 30s ran (see load-results)
- [x] Результаты → [docs/ops/load-results.md](../ops/load-results.md)

## Безопасность (§17)

- [x] Чужие идентификаторы в запросах отклоняются — repo tests; staging unauth `/v1/me` → 401
- [ ] Истёкшие сессии не принимают — pending dedicated case
- [x] Приостановленный член не проходит в закрытое — `/v1/home` → 403
- [ ] Перебор invite-кодов блокируется (BR03) — pending
- [ ] Кэш PWA после выхода не отдаёт закрытые API/ПДн — pending device
- [x] Rate limit на чувствительных эндпоинтах — default 120/min; staging override 10k/min verified (0×429 at 100 VU; 429 returns under 200 VU storm)
- [x] Нет секретов в клиенте и логах — web bundle has no bot token; DEV_SESSION off
- [x] OWASP ASVS L2 для API и админки → [docs/security/asvs-l2.md](../security/asvs-l2.md) (living checklist; not re-audited this pass)

## Акт

- [x] Тестовый стенд доступен заказчику — sslip URLs live (app/admin/site 200)
- [ ] UC чек лист заполнен → [uc-checklist.md](./uc-checklist.md) (partial; UC02–03 API path closed 2026-12-10 except bot observe + UC03-AC4 expire; UC01/04/05/07 admin·device still open)
- [x] Журнал дефектов: нет открытых critical/high → [defects.md](./defects.md) (open: medium only)
