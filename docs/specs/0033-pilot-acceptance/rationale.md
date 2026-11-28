# Rationale: 0033 Pilot acceptance

## Context

Features 1–28 shipped the product and handoff pack. TZ weeks 10–12 require pilot and act. Blockers are customer Q01/Q33, staging provider/domains (Q17/Q21), and human device/load evidence. Building more product features does not unblock the act.

## Options considered

### Option 1: Wait idle until customer answers

**Pros**: No wasted build.
**Cons**: Repo side CI/evidence gaps stay open; dry-run stays agent-only.

### Option 2: Process and evidence orchestration (chosen)

CI for hygiene, clear go-live links, honest templates; fill only what can be proven; leave Q answers and device/k6 to customer/staging.

**Pros**: Matches NFR09/§17 process; no invented answers.
**Cons**: Feature stays partially blocked until customer/staging.

### Option 3: Fake filled matrices and decide Q01/Q33 as Assumed

**Pros**: Looks complete.
**Cons**: Violates open-questions rules and AGENTS; unsafe for 152-FZ.

## Rationale

Option 2 keeps integrity: ship what the repo can prove, surface blockers, do not invent legal operator or site assets.

## References

- `docs/product/open-questions.md` Q01, Q17, Q21, Q33
- `docs/handoff/index.md`, `dry-run-log.md`
- `docs/acceptance/*`, `docs/ops/client-matrix.md`, `docs/ops/load-results.md`
