# Verify: 0033 Pilot acceptance

Date: 2026-11-29
Verdict: **BLOCKED** (repo-side AC-5…8 met; human/staging/Q33 still open)

## AC

- [ ] AC-1 Independent human dry-run — blocked (нужен тик «dry-run ок» от Nazir93)
- [ ] AC-2 Acceptance filled on staging — blocked (нет VPS/домена)
- [ ] AC-3 Ops matrix/load — blocked (серверов нет)
- [ ] AC-4 Q01/Q33 decided — Q01 **decided** (физлицо); Q33 **open** (ассеты позже) → still blocked for act
- [x] AC-5 CI `handoff:hygiene` step in `ci.yml`; local `pnpm handoff:hygiene` exit 0
- [x] AC-6 pilot-runbook documents staging bot / DEV_SESSION; seed refuse production (existing tests)
- [x] AC-7 pilot-runbook cites Q33 noindex
- [x] AC-8 metrics marked non-goal in runbook

## Evidence

- Customer answers 2026-11-29: `docs/handoff/customer-blockers.md`, `docs/product/open-questions.md`
- Dry-run supporting green on `e646610`+; human tick pending
- Local compose: DEV_SESSION + HTTP cookies (`77a0e57`)
