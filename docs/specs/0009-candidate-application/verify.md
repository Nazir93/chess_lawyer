# Verify: заявка кандидата · spec 0009 · updated 2026-11-27

_Steps derived from spec 0009 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## Commands

- [ ] `pnpm --filter @lcc/server exec vitest run src/modules/applications/domain src/modules/access/domain/principal.test.ts` → green → AC-2, AC-4, AC-7, AC-9
- [ ] `pnpm --filter @lcc/server exec tsc --noEmit` → exit 0 → AC-9
- [ ] `pnpm depcruise` → no violations → AC-9
- [ ] With api up: visitor + unused redemption `POST /v1/applications` → 201 draft; second create → 409 `application_already_open` → AC-1
- [ ] Patch + submit without consents → 422 `consent_required`; with consents → `submitted` → AC-2, AC-3
- [ ] Admin needs-info / approve / reject (reason required); approve leaves `memberships` empty → AC-5, AC-8
- [ ] Parallel withdraw vs approve → one wins, other `application_invalid_transition` → AC-4
- [ ] Self-review (admin = candidate user) → 403 `application_self_review` → AC-5

## UI / manual

- [ ] After invite redeem, CTA opens S04 form → AC-9
- [ ] S04: save draft, tick consents, submit → S05 submitted → AC-6, AC-9
- [ ] Admin A03: list/filter, card, needs_info message, approve/reject with reason (phone width OK) → AC-5, AC-9
- [ ] Candidate sees admin messages and decisionReason; no internal notes → AC-6
- [ ] After reject: cannot create until new unused redemption (+ cooldown if within 90d) → AC-7

## Acceptance-criteria coverage

- AC-1 create + unused redemption · AC-2 patch/get · AC-3 submit + consents · AC-4 transitions · AC-5 admin · AC-6 S05 · AC-7 Q02 · AC-8 no membership · AC-9 UI + audit + green checks
