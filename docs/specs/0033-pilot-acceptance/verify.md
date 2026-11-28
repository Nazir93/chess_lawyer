# Verify: 0033 Pilot acceptance

Date: 2026-11-28
Verdict: **BLOCKED** (repo-side AC-5 met; human/staging ACs open)

## AC

- [ ] AC-1 Independent human dry-run — blocked (TBD executor)
- [ ] AC-2 Acceptance filled on staging — blocked (needs staging + runs)
- [ ] AC-3 Ops matrix/load — blocked (Q17 staging)
- [ ] AC-4 Q01/Q33 decided — blocked (customer)
- [x] AC-5 CI `handoff:hygiene` step in `ci.yml`; local `pnpm handoff:hygiene` exit 0
- [x] AC-6 pilot-runbook documents staging bot / DEV_SESSION; seed refuse production (existing tests)
- [x] AC-7 pilot-runbook cites Q33 noindex
- [x] AC-8 metrics marked non-goal in runbook

## Evidence

- Commit `d126390` adds CI step + `docs/handoff/pilot-runbook.md`
- `pnpm handoff:hygiene` → OK after index link
- Dry-run log: empty-volume migrate proven (5434); AC-1 still fail until human executor
- Customer questionnaire: `docs/handoff/customer-blockers.md`
