# Pilot: приёмка на стенде

Недели 10–12 ТЗ: пилот с реальными (или согласованными) членами, заполненные чек листы, акт. Код MVP закрыт фичами 1–28; здесь только evidence и закрытие customer blockers.

### 34. Пилот и приёмка на стенде · in-progress

Закрыть go-live blockers handoff и довести приёмку до акта: ответы Q01/Q33, домены/провайдер Q17/Q21, независимый dry-run, device matrix, k6 на staging, журнал дефектов без critical/high.
**Done when:** независимый исполнитель поднял систему по `docs/handoff/` (AC-1); `docs/acceptance/*` заполнены на staging; client-matrix и load-results имеют evidence; Q01 ФИО + Q33 ассеты закрыты; VPS/домен сняты с `TODO(customer)`; critical/high дефекты закрыты; акт можно подписывать (вне репозитория). Staging sslip + iOS + k6 NFR02 (2026-12-06); API re-smoke 20/20 incl. offer expiry→next (2026-12-10); Q01 ФИО закрыт. Parked для акта: Q33, боевой домен/S3, device Android/Desktop/PWA, bot Telegram observe.
spec [0033](../specs/0033-pilot-acceptance/index.md) · code in `.github/workflows/`, `docs/handoff/`, `docs/acceptance/`, `docs/ops/`

- [x] Design it (spec): `/architect пилот и приёмка`
- [x] Build it: `/develop пилот и приёмка`
  - [x] CI handoff:hygiene → AC-5
  - [x] Go-live / dry-run / fill guides → AC-1, AC-4
  - [x] Acceptance/ops procedure (no fake numbers) → AC-2, AC-3, AC-6
- [x] Verify it: `/check verify пилот и приёмка` → [verify](../specs/0033-pilot-acceptance/verify.md) (AC-1 pass; AC-2…4 parked до данных заказчика)
- [x] Test it: `/test пилот и приёмка` · `pilot-acceptance.test.ts` + seed guards + cookie local HTTP
- [x] Review it (fresh model): `/check review` → [review](../reviews/2026-11-29-feat-pilot-acceptance.md); majors fixed (CARD_QR / SESSION_COOKIE_SECURE / DEV_SESSION local-only / Caddy deny)
- [x] Document it: `/document changelog` (feature 34 + local auth / CI fixes in Unreleased)
