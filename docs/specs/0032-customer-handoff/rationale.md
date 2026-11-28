# Rationale: 0032 Customer handoff

## Context

TZ §21 and NFR09 require a transferable package: repo access, run/deploy instructions, empty system, OpenAPI, admin/organizer guides, third-party list, licenses, and acceptance materials. Features 1–27 shipped the product and ops contour (`docs/ops/`, OpenAPI CI, migrations). Feature 28 is the last scope item: without a single customer-facing pack, acceptance stays fragmented across ~30 `verify.md` files and unfilled ops templates. Open questions: Q01 and Q33 remain `open`; Q17 and Q21 are `decided (default)` awaiting customer provider/domain choice. The pack must not invent those answers.

## Options considered

### Option 1: Docs only, link existing verify.md

Point the customer at AGENTS.md, ops runbooks, and per-feature verify files.

**Pros**: Fastest; no new seed code.

**Cons**: No unified UC/§17 checklist; no organizer/admin prose; licenses missing; weak NFR09 story.

### Option 2: Consolidated handoff + acceptance pack + staging demo seed (chosen)

`docs/handoff/` and `docs/acceptance/`, license/third-party manifests, local/staging fictional seed via module application services, Q18 design-folder handoff.

**Pros**: Matches TZ §21 deliverables; one entrypoint; seed supports demo without production risk; unblocks without waiting on Figma.

**Cons**: More writing; seed must respect module boundaries and name-hygiene checks.

### Option 3: Wait for Figma + live VPS before any handoff docs

**Pros**: Complete visual kit and real digests in docs.

**Cons**: Blocks on Q17/Q18/customer design; contradicts Q18 default and project schedule.

## Rationale

Option 2 closes the contractual deliverable list with artifacts the repo can already prove (OpenAPI, migrations, ops) plus the missing human guides and acceptance spine. Demo seed is allow-listed to local/staging so the empty-system path stays clean. Figma wait (Option 3) is unnecessary under Q18; the Figma clause is an explicit Assumed TZ deviation for MVP sign-off. Option 1 fails the admin/organizer instructions and license bullets.

Cross-check (2026-11-28, PASS_WITH_GAPS) closed gaps: seed write path via module services, demo dataset table, APP_ENV allow-list, hygiene without plaintext denylist, license command, defect severities, §17 security bullets + BR01–BR18, empty-system = migrate proof, bootstrap `SUPERADMIN_TELEGRAM_IDS`, dry-run log, go-live blockers, legal section, Q-status wording, references disclosure.

## References

- `docs/product/tz.md` §7, §17, §21
- `docs/product/open-questions.md` Q01, Q17, Q18, Q21, Q33
- `docs/specs/0002-data-model/index.md` (forward-only migrations)
- `docs/specs/0031-ops-backups-monitoring/index.md`
- `packages/contracts/openapi.json`
- `docs/design/design.md` (Source Sans 3 / Source Serif 4 OFL)
