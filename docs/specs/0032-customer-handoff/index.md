# 0032. Передача заказчику: пакет сдачи и приёмка

**Date**: 2026-11-28
**Status**: Accepted

## Summary

Закрываем раздел 21 ТЗ и NFR09: единый пакет `docs/handoff/` (запуск, выкат, админ, организатор), OpenAPI и миграции как артефакты сдачи, вымышленный seed только для local/staging, перечень сторонних сервисов и лицензий, мастер чек листы приёмки (UC01–UC07, §17, ASVS L2) и шаблон журнала дефектов. Figma по явному Assumed отклонению от ТЗ §21 (Q18): отдаём `docs/design/` и `packages/ui`. Пилот и акт блокируются на Q01/Q33 (open) и на выборе провайдера/доменов Q17/Q21 (decided default, ждёт ввода заказчика).

## Requirements

**User stories**:

- Как заказчик, я по инструкции поднимаю пустую систему с нуля и понимаю, как выкатить staging/production.
- Как суперадминистратор и организатор, я читаю отдельные инструкции по своим ролям без чтения всего репозитория.
- Как приёмщик, я прохожу единые чек листы UC01–UC07 и §17 и фиксирую дефекты; критические и высокие закрыты до акта.
- Как юрист/ИБ заказчика, я вижу перечень сторонних сервисов, лицензии библиотек и что демо данные вымышленные.

**Acceptance criteria**:

- **AC-1 (Handoff pack / NFR09)**: Directory `docs/handoff/` with Russian `index.md` (table of contents + ownership checklist from TZ §21 + go-live blockers for Q01/Q33 open and Q17/Q21 awaiting customer + legal/contractual: portfolio ban and 60-day warranty from act signing) linking: `run-local.md` (empty system via `pnpm install` / `pnpm dev:up` / `pnpm --filter @lcc/server db:migrate`, bootstrap via `SUPERADMIN_TELEGRAM_IDS` + bot username), `deploy.md` (pointers to `infra/scripts/deploy.sh`, `infra/scripts/migrate.sh`, `docs/ops/secrets.md`, `access.md`, staging vs production, post-handover key rotation for bot/VAPID/S3/age), `admin-guide.md` (A02–A12 flows from TZ §3.2 / §6, Russian, demo data only if screenshots), `organizer-guide.md` (events, results, check-in S17), `dry-run-log.md` (template for a non-author fresh-clone install). Does not duplicate ops runbooks; links `docs/ops/*`. Placeholders marked `TODO(customer)` (greppable).
- **AC-2 (OpenAPI + schema + empty system)**: Committed `packages/contracts/openapi.json` regenerates cleanly (`pnpm contracts:openapi` exit 0, no diff). Existing contracts tests keep OpenAPI structurally valid; handoff notes that every HTTP route owned by contracts must appear in that file (generator is the SoT; drift fails CI). `docs/handoff/schema.md` lists migration location (`apps/server/drizzle/`), forward-only policy (cite [0002](../0002-data-model/index.md)), local migrate command `pnpm --filter @lcc/server db:migrate`, deploy migrate `infra/scripts/migrate.sh`, and empty-system proof: migrate on empty Postgres yields BR/privacy seed only (no demo). No production dump and no committed `pg_dump` in the pack (avoids drift).
- **AC-3 (Fictional demo seed)**: Script `pnpm --filter @lcc/server seed:demo` boots Nest application context and writes **only through owning modules' application services** (users/membership via auth+membership, venues via venues, events/registrations via events, tournament results and rating protocol **only** via rating). No cross-module SQL. Guard: **allow-list** `APP_ENV ∈ {local, staging}`; refuse otherwise (including production) and refuse if `DATABASE_URL` host looks like a production hostname pattern documented in the script. Idempotent re-run (upsert by reserved `telegram_id`). Documented in `docs/handoff/demo-data.md`.

  **Demo dataset** (fixed counts):

  | Entity              | Count / shape                                                                                                                                      |
  | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Members             | 12 users, `telegram_id` in reserved non-real range `9000000001`–`9000000012`, fictional Russian names from seed allowlist only                     |
  | Membership statuses | Cover `active`, `suspended`, `terminated` plus at least one applicant path if tables allow                                                         |
  | Roles               | 1 superadmin (also in `SUPERADMIN_TELEGRAM_IDS` for local), 1 admin, 1 organizer, rest members                                                     |
  | Venues              | 3 invented Moscow venues (text address only; **no photos**, avatar/cover = null or generated solid-color placeholder bytes, never reference JPEGs) |
  | Events              | ≥1 draft, ≥1 published upcoming, ≥1 completed; one completed has a rated tournament with protocol written via `rating`                             |
  | Login               | Demo users are loginable on local/staging only via `DEV_SESSION_ISSUER=1` (never production); document the issuer endpoint in `demo-data.md`       |

- **AC-4 (Third parties + licenses)**: `docs/handoff/third-parties.md` built from `apps/server/src/env.ts` keys, compose services, and stack 0001: Telegram Bot/Login/Mini App, PostgreSQL, Valkey, object storage via the S3 API (three roles), Caddy, Docker/VPS/registrar (placeholders `TODO(customer)`), SOPS/age, GlitchTip, Uptime Kuma, optional SmartCaptcha/Metrika, VAPID push (+ browser push relays FCM/APNs/Mozilla as dependency of Web Push), map/geocode if env names one. Columns: service, purpose, data transferred (ПДн yes/no for TZ §19), owner = customer. `docs/handoff/licenses.md` regenerated by root script `pnpm licenses:report` → `license-checker` (or `pnpm licenses list --json`) over **production** deps of all workspaces, written to `docs/handoff/licenses.md`; fonts Source Sans 3 / Source Serif 4 OFL from `packages/ui/fonts/` and `docs/design/design.md` (Q18). No invented license text.
- **AC-5 (Acceptance checklists / TZ §17)**: `docs/acceptance/uc-checklist.md` with UC01–UC07 from TZ §7 split into stable IDs per condition (`UC02-AC1`, …) as checkboxes. `docs/acceptance/qa-checklist.md` enumerates every §17 bullet including security: foreign IDs, expired sessions, suspended member, invite-code brute-force, PWA cache after logout, rate limit, no secrets in client/logs; BR01–**BR18**; device matrix → `docs/ops/client-matrix.md`; load → `docs/ops/load-results.md`; ASVS → `docs/security/asvs-l2.md`. `docs/acceptance/defects.md` template fields: ID, UC/§17 item, steps, evidence, owner, opened/closed, status; severities: **critical** = RBAC bypass, data loss, or no login; **high** = wrong money/capacity/rating protocol or PII leak; **medium** = major UX/flow break with workaround; **low** = cosmetic/copy. Rule: no act while critical/high open.
- **AC-6 (Design handoff / Q18 Assumed TZ deviation)**: `docs/handoff/design.md` states TZ §21 Figma clause is replaced for MVP by the in-repo design system (`docs/design/design.md`, `screen-map.md`, `packages/ui`) pending customer sign-off of this Assumed. `docs/design/references/` is reference-only third-party VibeChess screenshots (real names/photos); excluded from builds and seed; customer must accept third-party content remains internal. Portfolio ban and warranty live in `index.md` legal section (not only in design.md).
- **AC-7 (Repo hygiene gate)**: Script `scripts/handoff-hygiene.mjs` (or `pnpm handoff:hygiene`): (1) seed may only use its own fictional name allowlist; (2) at check time scan `docs/design/references/findings.md` + `README.md` for Cyrillic person-name candidates and ensure those strings do **not** appear in path scope `apps/server/src/**/*seed*`, `**/fixtures/**`, `docs/handoff/**`, `docs/acceptance/**`, `CHANGELOG*`, and built `apps/*/dist` / `apps/site/dist` when present; **never** commit a plaintext denylist of reference people. Also: every file linked from `docs/handoff/index.md` exists; gitleaks (or documented secret patterns) over `docs/handoff/`; pack contains no production dump. Ownership checklist in index covers domain, bot, VAPID, monitoring, repo transfer to customer account, release tag.

## Decision

**Chosen option**: Option 2: Consolidated `docs/handoff/` + `docs/acceptance/` pack with staging/local fictional seed, license/third-party manifests, and Q18 design folder handoff (no Figma wait).

**Decision that was "needs a decision"**: Figma replacement (Assumed TZ §21 deviation), empty-system = migrate on empty DB (no dump artifact), seed write path = Nest application services per owning module.

**Assumed**:

- Q01 operator name stays placeholder until customer answers; pilot blocked.
- Q17/Q21 concrete provider and domains stay placeholders (`decided (default)` awaiting customer); scripts remain portable.
- Q33 site copy/assets stay draft (`open`); public index off until customer content.
- **Figma (TZ §21 / §10)**: Assumed MVP deviation needing customer sign-off; in-repo design system replaces Figma edit-rights transfer. If customer later commissions Figma, transfer is a Follow-up.
- Full k6/device matrix fill and restore drill log remain ops evidence from feature 27; handoff only ensures templates and links.
- Defect closure for act is a process gate, not automated CI red.
- Reference screenshots stay in repo for internal design work; handoff discloses third-party content and exclusion from seed/builds.

**Implementation skills**: `document` (`.agents/skills/document/`) · `develop` · `check`

## Rationale

Обоснование и варианты: см. [rationale.md](./rationale.md).

## Feature design

### Data model sketch

| Change     | Detail                                                                             |
| ---------- | ---------------------------------------------------------------------------------- |
| App schema | none required for docs                                                             |
| Demo seed  | writes via module application services only; reversible by wiping staging/local DB |

### State transitions

Handoff pack: draft docs → complete templates → customer dry-run empty install (log in `dry-run-log.md`) → staging demo seed → acceptance evidence filled → act (outside repo).

### API surface

| Artifact                 | Method | Key inputs                  | Key outputs                        | Auth          | Key errors                       |
| ------------------------ | ------ | --------------------------- | ---------------------------------- | ------------- | -------------------------------- |
| `pnpm contracts:openapi` | CLI    | Zod contracts               | `openapi.json`                     | —             | non-zero if drift                |
| `seed:demo`              | CLI    | `APP_ENV` ∈ {local,staging} | fictional rows via module services | local/staging | refuse outside allow-list        |
| `pnpm licenses:report`   | CLI    | workspace prod deps         | `docs/handoff/licenses.md`         | —             | non-zero if tool missing         |
| `pnpm handoff:hygiene`   | CLI    | paths above                 | exit 0/1                           | —             | fail on name leak / missing link |

No new HTTP endpoints.

### Value sourcing

| Action                        | Value         | Source                                                                                          |
| ----------------------------- | ------------- | ----------------------------------------------------------------------------------------------- |
| OpenAPI body                  | paths/schemas | `packages/contracts` Zod + `pnpm contracts:openapi`                                             |
| Empty system                  | schema        | drizzle migrations ([0002](../0002-data-model/index.md) forward-only) + BR/privacy seed only    |
| Bootstrap admin               | telegram ids  | `SUPERADMIN_TELEGRAM_IDS` in `.env.example` / run-local                                         |
| Demo people                   | names, ids    | hard-coded fictional allowlist + reserved `telegram_id` range in seed module                    |
| Demo photos                   | bytes         | none or generated placeholders (not reference JPEGs)                                            |
| License rows                  | SPDX/name     | `pnpm licenses:report` over production workspace deps                                           |
| Font licenses                 | OFL text      | `packages/ui/fonts/` + design.md (Source Sans 3, Source Serif 4)                                |
| UC AC text                    | checkboxes    | TZ §7 split per condition with stable IDs                                                       |
| QA bullets                    | checkboxes    | TZ §17 full list including security; BR01–BR18                                                  |
| Defect severities             | definitions   | AC-5 criteria above                                                                             |
| Third parties                 | list          | `env.ts` + compose services + 0001 + map/push relays                                            |
| Admin/organizer guide content | flows         | TZ §3.2, §6 (A02–A12, S17) + feature `verify.md` pointers                                       |
| Design deliverable            | paths         | Q18 Assumed + existing design docs                                                              |
| Hygiene forbidden tokens      | strings       | extracted at runtime from `docs/design/references/{findings,README}.md` (no committed denylist) |
| Warranty / portfolio ban      | prose         | TZ §21 → `docs/handoff/index.md` legal section                                                  |

### Module edges

| Edge                                                                      | Why                                                      |
| ------------------------------------------------------------------------- | -------------------------------------------------------- |
| `apps/server` seed CLI                                                    | demo data via Nest context + module application services |
| owning modules (auth, membership, venues, events, tournaments, rating, …) | only writer of own tables; rating sole protocol writer   |
| `packages/contracts`                                                      | OpenAPI artifact                                         |
| `docs/handoff`, `docs/acceptance`                                         | customer pack                                            |
| root `package.json` scripts                                               | `licenses:report`, `handoff:hygiene`                     |
| no new Nest domain module                                                 | —                                                        |
| 0001 dependency map                                                       | no new module; seed is a CLI entry, not a domain module  |

### Key invariants

- Production never receives demo seed (allow-list guard).
- Reference screenshot identities never enter seed, fixtures, handoff/acceptance prose examples, changelogs, or shipped `dist`.
- OpenAPI in git matches generators (CI).
- Handoff docs do not embed secrets.
- Seed never bypasses module write boundaries or rating protocol ownership.

### Security model

- Seed guard allow-list on `APP_ENV` (+ DATABASE_URL host check).
- Access/secrets remain in `docs/ops` with least privilege; post-handover rotation documented.
- ASVS checklist linked, not rewritten.
- gitleaks over handoff docs.

### Configuration required

- Existing env only; document `APP_ENV`, `SUPERADMIN_TELEGRAM_IDS`, `DEV_SESSION_ISSUER`, bot username for bootstrap/demo login.
- No new production secrets for this feature.

### Failure & edge cases

- OpenAPI drift → CI fails; handoff blocked until regenerated.
- Seed outside allow-list → exit non-zero, no writes.
- Customer missing Q01/Q33 or Q17/Q21 input → install docs work with `TODO(customer)`; go-live blockers section marks blocked.
- Incomplete defect register → act checklist fails AC-5 process rule.
- Hygiene hit on reference name → CI/script fails until removed.

### Critical tests

| Scenario                                                                                   | AC               |
| ------------------------------------------------------------------------------------------ | ---------------- |
| `pnpm contracts:openapi` clean                                                             | AC-2             |
| `seed:demo` allowed on local and staging; refuses production                               | AC-3             |
| Seed uses only allowlisted fictional names                                                 | AC-3, AC-7       |
| Hygiene script: no reference-derived names in scoped paths; all index links exist; no dump | AC-7             |
| gitleaks (or secret pattern check) over `docs/handoff/`                                    | AC-7 / invariant |
| `docs/handoff/index.md` links all required guides + legal + go-live                        | AC-1             |
| UC checklist contains UC01–UC07 with stable per-condition IDs                              | AC-5             |
| QA checklist includes §17 security bullets and BR01–BR18                                   | AC-5             |
| Defects template has severity definitions + required fields                                | AC-5             |
| `third-parties.md` and `licenses.md` exist non-empty                                       | AC-4             |
| Design handoff page cites Q18 Assumed / no Figma for MVP                                   | AC-6             |

Test signal: `configured` (scripts + doc presence); customer dry-run and filled matrices are manual.

## Build plan

Approach: **Tracer Bullet** (thin end to end handoff pack).

1. [x] Scaffold `docs/handoff/index.md` (ownership, legal, go-live, TOC) + guides linking ops → AC-1, AC-6
2. [x] `schema.md` + OpenAPI verify notes in handoff → AC-2
3. [x] Demo seed CLI (Nest context, module services, allow-list guard, idempotent) + `demo-data.md` → AC-3
4. [x] `third-parties.md` + `pnpm licenses:report` → AC-4
5. [x] `docs/acceptance/*` UC + QA + defects templates → AC-5
6. [x] `handoff:hygiene` script + tests; typecheck; tick scope build boxes → AC-7

## Consequences

- Customer can navigate one folder to install, operate, and accept.
- Pilot/act still wait on customer Q01/Q33 (and Q17/Q21 provider/domain input) plus filled ops evidence.
- No Figma transfer in MVP reduces unblock time; design system in repo is the UI kit (Assumed deviation).
- Seed respects modular write boundaries.

## Follow-up

- Real Figma transfer if commissioned later (clears Assumed).
- SBOM (CycloneDX) if customer security asks.
- English handoff pack.
- Auto-fill acceptance from CI evidence.

## Related specs

- [0001](../0001-stack-and-architecture/index.md)
- [0002](../0002-data-model/index.md)
- [0003](../0003-design-system/index.md)
- [0030](../0030-audit-settings-export/index.md)
- [0031](../0031-ops-backups-monitoring/index.md)
- [TZ §17, §21](../../product/tz.md)
