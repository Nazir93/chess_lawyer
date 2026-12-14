# Verify: 0033 Pilot acceptance

Date: 2026-12-14
Verdict: **PARTIAL** (API re-smoke **20/20** on `app.lawyerchess.com` @ `de6be39` 2026-12-14; Q01 FIO closed; act waits on Q33 contacts/channel, production VPS/S3, device Android/Desktop Mini App/installed PWA, bot Telegram observe)

## AC

- [x] AC-1 Independent human dry-run — Nazir93 tick 2026-11-29 (`docs/handoff/dry-run-log.md`)
- [ ] AC-2 Acceptance filled on staging — **partial** (2026-12-14 API 20/20 on lawyerchess; Telegram iOS ok; Desktop browser/PWA shell ok 2026-12-12; Android Mini App + Telegram Desktop Mini App + installed PWA + bot Telegram observe still open)
- [x] AC-3 Ops matrix/load — load-results re-run after `9c4e32f`: 9 VU 100% / 100 VU 0×429 p95 156 ms; concurrent-200 still hits override ceiling on one IP (documented, not act blocker). client-matrix: Telegram iOS ok
- [x] AC-4 Q01/Q33 decided — Q01 form + FIO closed (Асланов Назир Имамудинович, 2026-12-10); Q33 **partial** 2026-12-12 (логотип утверждён, тексты черновик ok для пилота; контакты/канал/Метрика позже; индексация off) → act still waits on contacts/channel + production S3
- [x] AC-5 CI `handoff:hygiene` step in `ci.yml`; local `pnpm handoff:hygiene` exit 0
- [x] AC-6 staging bot preferred; DEV_SESSION local-only (env + Caddy 404 `/v1/dev`); seed refuse production; rechecked 2026-12-06 DEV → 404
- [x] AC-7 pilot-runbook cites Q33 noindex; app `X-Robots-Tag: noindex` on sslip
- [x] AC-8 metrics marked non-goal in runbook

## Evidence

- Dry-run pass: `docs/handoff/dry-run-log.md`
- Staging live: `docs/handoff/customer-blockers.md` (2026-12-06 sslip)
- API smoke + seed: `docs/acceptance/uc-checklist.md`, `qa-checklist.md` (evening re-smoke: auth/home/register/idempotency/unregister/past/ratings; web trainers bundle keys)
- Load: `docs/ops/load-results.md` + VPS `/tmp/k6-mixed-9.txt`, `/tmp/k6-mixed-100.txt`, `/tmp/k6-concurrent-200.txt`, `/tmp/k6-register-peak.txt`
- Defects: `docs/acceptance/defects.md` (DEF-001, DEF-002 **verified fixed**; no open critical/high)
- Trainers: `lcc/web:sslip` contains `now.openSprint` / `trainers.sprintTitle`; Mini App CTA still needs device tick
