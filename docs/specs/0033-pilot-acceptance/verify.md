# Verify: 0033 Pilot acceptance

Date: 2026-12-14 (~22:10 UTC)
Verdict: **PARTIAL** (engineer pass green; act still blocked on customer/device)

Fresh pass 2026-12-14: staging HEAD `b27e9fd`; API smoke **20/20** on `app.lawyerchess.com`; health `/live` `/ready` `/healthz` 200; DEV `/v1/dev/*` 404; site rebuild without localhost bake-in (`lawyerchess.com` + `app.lawyerchess.com` + `@Code1618bot`); app/admin `X-Robots-Tag: noindex`; public site meta `noindex`. Q01 FIO closed. Act waits on Q33 contacts/channel, production VPS/S3, BotFather Domain, device Android/Desktop Mini App/installed PWA, bot Telegram observe, Telegram Login Widget on bare browser.

## AC

- [x] AC-1 Independent human dry-run — Nazir93 tick 2026-11-29 (`docs/handoff/dry-run-log.md`)
- [ ] AC-2 Acceptance filled on staging — **partial** (2026-12-14 API 20/20; Telegram iOS ok; Desktop browser/PWA shell ok 2026-12-12; site canonical/API origins fixed 2026-12-14; Android Mini App + Telegram Desktop Mini App + installed PWA + bot Telegram observe + Login Widget still open)
- [x] AC-3 Ops matrix/load — load-results re-run after `9c4e32f`: 9 VU 100% / 100 VU 0×429 p95 156 ms; concurrent-200 still hits override ceiling on one IP (documented, not act blocker). client-matrix: Telegram iOS ok
- [x] AC-4 Q01/Q33 decided — Q01 form + FIO closed (Асланов Назир Имамудинович, 2026-12-10); Q33 **partial** 2026-12-12 (логотип утверждён, тексты черновик ok для пилота; контакты/канал/Метрика позже; индексация off) → act still waits on contacts/channel + production S3
- [x] AC-5 CI `handoff:hygiene` step in `ci.yml`; local `pnpm handoff:hygiene` exit 0 (rechecked 2026-12-14)
- [x] AC-6 staging bot preferred; DEV_SESSION local-only (env + Caddy 404 `/v1/dev`); seed refuse production; rechecked 2026-12-14 DEV → 404
- [x] AC-7 pilot-runbook cites Q33 noindex; app/admin `X-Robots-Tag: noindex`; site meta `noindex` (rechecked after site rebuild)
- [x] AC-8 metrics marked non-goal in runbook

## Evidence

- Dry-run pass: `docs/handoff/dry-run-log.md`
- Staging live: `docs/handoff/customer-blockers.md` (lawyerchess.com on VPS `85.198.87.91`)
- API smoke + seed: `docs/acceptance/uc-checklist.md`, `qa-checklist.md` (2026-12-14 re-smoke **20/20** @ `b27e9fd`)
- Load: `docs/ops/load-results.md` + VPS `/tmp/k6-mixed-9.txt`, `/tmp/k6-mixed-100.txt`, `/tmp/k6-concurrent-200.txt`, `/tmp/k6-register-peak.txt`
- Defects: `docs/acceptance/defects.md` (DEF-001…003 **verified fixed**; no open critical/high)
- Site bake-in: rebuild `lcc/site:sslip` 2026-12-14 with `PUBLIC_SITE_ORIGIN` / `PUBLIC_API_BASE` / bot username (DEF-003)
- Browser: `https://app.lawyerchess.com` login shell renders; Login Widget → **Bot domain invalid** until BotFather Domain = `app.lawyerchess.com` (bot username baked; webhook already correct 2026-12-15)
- Bot API: `getWebhookInfo` url=`https://app.lawyerchess.com/v1/telegram/webhook`, pending=0, last_error=None; `getMe`=@Code1618bot
