# 0033. Пилот и приёмка на стенде

**Date**: 2026-11-28
**Status**: In Progress

## Summary

После фич 1–28 закрываем процесс приёмки в репозитории: CI для `handoff:hygiene`, гайд пилота, честные слоты evidence. Q01/Q33 остаются у заказчика. Staging acceptance (вымышленные данные) отделён от пилота с реальными членами и акта. Акт вне репо.

## Requirements

**User stories**:

- Как заказчик, я вижу что доказано в репо и что ждёт моих ответов (Q01/Q33, домены).
- Как приёмщик, я заполняю UC/§17 и defects на staging без поддельных цифр.
- Как оператор, я гоняю device matrix и k6 только на staging.

**Acceptance criteria**:

- **AC-1 (Independent dry-run)**: Template `docs/handoff/dry-run-log.md` has fields **Автор handoff** and **Исполнитель (человек)**; mandatory steps are: clean clone/worktree, install, env from example, migrate on empty DB, health (live+ready+healthz), OpenAPI clean, hygiene clean. Optional: seed:demo, DEV_SESSION. Agent proxy runs are supporting only; **pass for AC-1 requires human executor ≠ handoff author** (manual reviewer tick). Partial agent run = fail with blockers listed, not pass.
- **AC-2 (Staging acceptance, fictional only)**: Until Q01 is decided, only fictional members on staging. `docs/acceptance/uc-checklist.md` and `qa-checklist.md` filled against staging (or marked blocked). `defects.md`: closed means status `verified` or `wontfix` with owner; act requires zero `open` critical/high. Security §17 bullets live in qa-checklist (already). Freshness: each filled file records commit/tag + UTC date; act uses same tag.
- **AC-3 (Ops evidence on staging)**: Minimum device matrix rows: Telegram iOS, Android, Desktop Mini App; installed PWA iOS and Android. Any empty required row blocks act. `load-results.md` must include mixed-reads (NFR02 p95≤800), register-peak (count≤capacity), concurrent-200 (NFR13 p95≤800) or explicit blocked. Restore drill: current or blocked with reason. No invented numbers.
- **AC-4 (Customer blockers)**: Q01/Q33 stay `open` until customer; handoff go-live table stays blocked. Q17/Q21: close when `docs/handoff/index.md` ownership rows for provider, domains, bot, S3, GlitchTip, release tag lose `TODO(customer)`. Manual check vs `open-questions.md` (no script required in MVP).
- **AC-5 (CI hygiene)**: Step `pnpm handoff:hygiene` in `.github/workflows/ci.yml` job `quality` after Dependency boundaries. Must pass without `.name-denylist` (gitignored).
- **AC-6 (Auth on staging for UC)**: Prefer dedicated staging bot token (not production). DEV_SESSION only behind VPN/IP allow, off after demos. Document in `docs/handoff/pilot-runbook.md`. AC-6 does not forbid a staging bot; it forbids production bot + production seed.
- **AC-7 (Q33 site)**: While Q33 open, public site stays non-indexed (existing NFR15 / site config); note in pilot-runbook; no new site feature unless broken.
- **AC-8 (Pilot metrics non-goal)**: TZ §1 pilot KPI proposals (80% login, 3 taps, 5 min review) are **out of repo acceptance** for this feature; tracked outside or Follow-up.

## Decision

**Chosen option**: Process and evidence orchestration (docs + CI). Staging acceptance with fictional data ≠ real-member pilot/act.

**Assumed**: Q01 form + FIO decided (физлицо; Асланов Назир Имамудинович, 2026-12-10); Q33 assets still open; VPS/domain TBD. Repo-side process done means CI + runbook + honest templates + dry-run tick; act blocked until Q33 assets, production evidence. DEV_SESSION is local-only.

**Implementation skills**: `develop` · `document` · `check`

## Rationale

См. [rationale.md](./rationale.md).

## Feature design

### Data model sketch

None.

### API surface

| Artifact                        | Notes      |
| ------------------------------- | ---------- |
| CI step handoff:hygiene         | AC-5       |
| `docs/handoff/pilot-runbook.md` | AC-1,4,6,7 |
| dry-run-log template fields     | AC-1       |

### Value sourcing

| Action          | Value                  | Source                      |
| --------------- | ---------------------- | --------------------------- |
| Dry-run pass    | human tick             | dry-run-log author≠executor |
| UC/QA           | checkboxes             | TZ §7/§17 on staging        |
| Matrix/load     | measurements           | staging runs only           |
| Q01/Q33         | decided                | customer → open-questions   |
| Ownership TODOs | closed                 | handoff index rows          |
| Hygiene         | exit 0                 | pnpm handoff:hygiene        |
| Site index      | noindex while Q33 open | apps/site + NFR15           |

### Module edges

`.github/workflows/ci.yml`, `docs/handoff/*`, `docs/acceptance/*`, `docs/ops/*`. No Nest module.

### Key invariants

- No invented Q01/Q33, k6, or device results.
- No real-member PII on staging before Q01 decided.
- Production never seeded.

### Security model

Staging bot separate; DEV_SESSION restricted; no secrets in evidence attachments.

### Configuration required

Existing; staging secrets per ops/secrets.md.

### Failure & edge cases

No staging → AC-3 blocked. Open Q01 → real pilot/act blocked. Open critical defect → act blocked.

### Critical tests

| Scenario                                                   | AC       |
| ---------------------------------------------------------- | -------- |
| CI step present and `pnpm handoff:hygiene` exits 0 locally | AC-5     |
| seed production refuse (existing)                          | AC-6     |
| dry-run template has author + human executor fields        | AC-1     |
| pilot-runbook cites Q01/Q33/Q33 noindex and staging auth   | AC-4,6,7 |

## Build plan

1. CI `handoff:hygiene` after depcruise → AC-5
2. `docs/handoff/pilot-runbook.md` + dry-run template fields → AC-1,4,6,7,8
3. Ops/acceptance freshness notes (no fake fills) → AC-2, AC-3
4. Typecheck/hygiene green; scope tick → all

## Consequences

Repo proves process; act waits on customer and human evidence.

## Follow-up

Real-member pilot after Q01; stage 2 after act; optional script syncing Q status.

## Related specs

- [0031](../0031-ops-backups-monitoring/index.md)
- [0032](../0032-customer-handoff/index.md)
- [TZ §1, §17–§18, §21](../../product/tz.md)
