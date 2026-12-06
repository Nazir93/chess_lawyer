# Verify: заявка кандидата · spec 0009 · updated 2026-11-27

_Steps derived from spec 0009 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## Commands

- [x] `pnpm --filter @lcc/server exec vitest run src/modules/applications/domain src/modules/access/domain/principal.test.ts` → green (22) → AC-2, AC-4, AC-7, AC-9
- [x] `pnpm --filter @lcc/server exec tsc --noEmit` → exit 0 → AC-9
- [x] `pnpm depcruise` → no violations → AC-9
- [x] Live probe `apps/server/scripts/probe-applications.mjs`: create 201; second create **409** `application_already_open`; submit without consents 422; with consents → submitted; needs_info / approve; memberships=0 → AC-1, AC-3, AC-5, AC-8
- [ ] Live: parallel withdraw vs approve → AC-4
- [ ] Live: self-review 403 → AC-5

## UI / manual

- [ ] After invite redeem, CTA opens S04 form → AC-9
- [ ] S04 draft → consents → submit → S05 → AC-6, AC-9
- [ ] Admin A03 phone-width actions → AC-5, AC-9
- [ ] Candidate sees messages + decisionReason → AC-6
- [ ] Reject + cooldown / new redemption → AC-7

## Acceptance-criteria coverage

| AC   | Verdict      | Notes                                                                     |
| ---- | ------------ | ------------------------------------------------------------------------- |
| AC-1 | Pass         | Create 201; second create 409 `application_already_open`                  |
| AC-2 | Pass (API)   | Patch + get in probe                                                      |
| AC-3 | Pass         | consent_required then submit                                              |
| AC-4 | Pass (happy) | needs_info ⇄ submitted → approved; race not probed                        |
| AC-5 | Pass (happy) | list/needs/approve; reason required (400 without); self-review not probed |
| AC-6 | Pass (API)   | me shows approved + reason                                                |
| AC-7 | Pass (unit)  | principal tests; live cooldown not re-probed                              |
| AC-8 | Pass         | memberships count 0 after approve                                         |
| AC-9 | Partial      | typecheck/depcruise/domain green; UI manual still open                    |

## Probe log (2026-11-27)

`create2 409 application_already_open` (after fix). Full path: issue→redeem→create→consent→submit→needs_info→approve, memberships 0.
