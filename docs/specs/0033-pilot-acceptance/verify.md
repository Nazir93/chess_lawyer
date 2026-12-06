# Verify: 0033 Pilot acceptance

Date: 2026-12-06
Verdict: **PARTIAL** (staging sslip acceptance started; act still waits on FIO, Q33 assets, production domain/S3, device matrix, full NFR load)

## AC

- [x] AC-1 Independent human dry-run — Nazir93 tick 2026-11-29 (`docs/handoff/dry-run-log.md`)
- [ ] AC-2 Acceptance filled on staging — **in progress** on sslip (uc/qa partial; see checklists 2026-12-06)
- [ ] AC-3 Ops matrix/load — **partial**: load-results smoke + client-matrix template updated; device cells + full k6 blocked (DEF-001)
- [ ] AC-4 Q01/Q33 decided — Q01 form decided (физлицо); FIO + Q33 assets still open → act blocked
- [x] AC-5 CI `handoff:hygiene` step in `ci.yml`; local `pnpm handoff:hygiene` exit 0
- [x] AC-6 staging bot preferred; DEV_SESSION local-only (env + Caddy 404 `/v1/dev`); seed refuse production; rechecked 2026-12-06 DEV → 404
- [x] AC-7 pilot-runbook cites Q33 noindex; app `X-Robots-Tag: noindex` on sslip
- [x] AC-8 metrics marked non-goal in runbook

## Evidence

- Dry-run pass: `docs/handoff/dry-run-log.md`
- Staging live: `docs/handoff/customer-blockers.md` (2026-12-06 sslip)
- API smoke + seed: `docs/acceptance/uc-checklist.md`, `qa-checklist.md`
- Load smoke: `docs/ops/load-results.md` + VPS `/tmp/k6-mixed-reads.txt`
- Defects: `docs/acceptance/defects.md` (DEF-001, DEF-002 medium; no open critical/high)
