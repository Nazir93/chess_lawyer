# Review, feat/customer-handoff (feature 28, spec 0032), 2026-11-28

**Reviewed by**: Claude Sonnet 5.5 (author on Composer)
**Scope**: 13 scope groups (spec 0032, `docs/handoff/**` 11 files, `docs/acceptance/**` 3 files, `apps/server/src/db/seed/demo/**` 6 files, `demo-users.service.ts`, `auth.module.ts`, `auth/index.ts`, `membership.service.ts` + test, `scripts/handoff-hygiene.mjs`, `scripts/licenses-report.mjs`, root and server `package.json`), uncommitted
**Verdict**: **Pass with notes** (H1–H3 fixed 2026-11-28 after review: hygiene allowlist + required index links + admin A-codes; M1/M2/M3/M4/M6 mitigated. Remaining Medium notes: staging notification side effects M5, licenses include transitive/dev)

Severity mapping from `review-guide.md`: Critical = Blocker, High = Major, Medium/Low = Minor, Notes = Nit and observations.

## Summary

The change adds a customer pack (`docs/handoff`, `docs/acceptance`), a fictional demo seed that runs in a Nest application context and writes through module services, a `handoff:hygiene` gate and a `licenses:report` generator. The seed boundary design is sound: `pnpm depcruise` is green, 16 targeted tests pass, and there are two layers of production refusal (CLI guard plus `MembershipService`). The headline problems are that the hygiene gate for reference-derived names is **vacuous** (it checks 0 names and still prints OK), its link check has a regex bug, and the admin guide's A-screen numbering contradicts TZ §6. Several smaller guard, idempotency and doc-accuracy issues follow.

Checks run during review (read-only): `node scripts/handoff-hygiene.mjs` → `handoff hygiene OK (checked 0 reference name candidates)`; `pnpm depcruise` → no violations; `vitest run src/db/seed/demo src/modules/membership/application/membership.service.test.ts` → 16 passed.

## Critical

None.

## High

### H1. Name-leak gate checks zero names and passes, `scripts/handoff-hygiene.mjs:80-131`

**Problem**: The "reference-derived names" list is extracted from `docs/design/references/findings.md` and `README.md` with a Cyrillic Title Case regex. Those two files contain no person names (the real names are only inside the JPEG screenshots), so the banned set is empty. The script prints `checked 0 reference name candidates` and exits 0. Spec AC-7 and `verify.md` ("AC-7: `pnpm handoff:hygiene` exit 0") record this as a pass.
**Why it matters**: The invariant "reference screenshot identities never enter seed, fixtures, handoff, changelog or `dist`" has no enforcement at all, while the evidence says it does. A real name pasted into the seed or a doc would pass. The check also never fails on "0 candidates", so it cannot tell "clean" from "broken".
**Suggested fix**: Fail closed when the candidate set is empty, or change the source of truth (for example an optional gitignored local denylist file supplied at check time, or an explicit documented limitation in AC-7 and `verify.md` that the gate is structural only). Correct the `verify.md` AC-7 evidence so it does not claim the name scan ran. Add a unit test with a fixture that proves a planted name is detected.

### H2. Index link check never matches `../acceptance/` links, and required links are not asserted, `scripts/handoff-hygiene.mjs:39`

**Problem**: In the regex literal `\\.\\.\/acceptance\/...` the `\\.` means "a backslash followed by any character", so `[…](../acceptance/uc-checklist.md)` is never matched. Only `./…` links are verified. Separately, nothing asserts that the index actually contains the required links (run-local, deploy, admin, organizer, dry-run, legal, go-live): deleting a row from `index.md` still passes both the script and `handoff-pack.test.ts` (which checks file existence only). The Critical-tests row "`docs/handoff/index.md` links all required guides + legal + go-live" is not implemented.
**Why it matters**: The three acceptance links (UC, QA, defects) in the index, including the "no act while critical/high open" rule, can rot silently. Anchored links (`./x.md#a`) would also false-fail because the anchor is part of the path.
**Suggested fix**: Match any relative markdown link (`./` and `../`), strip `#fragment`, and resolve against the index directory. Add an explicit required-links list and assert each appears in `index.md`.

### H3. Admin guide A-codes contradict TZ §6, `docs/handoff/admin-guide.md:14-46`

**Problem**: AC-1 says the guide covers "A02–A12 flows from TZ §3.2 / §6". The guide's mapping differs from the TZ: TZ A03 is applications, A04 members, A06 events (create/publish/cancel/assign organizers), A07 attendance and no-shows, A08 tournaments and results, A09 ratings (recalculate and protocol), A11 audit and admin roles. The guide has A03–A04 as members and statuses, A06 as applications, A07–A08 as events and results, **A09 as venues and files** (venues are not an A-screen in the TZ), and has no rating admin section at all (A09 `POST /v1/admin/rating/recalculate`, ledger). A07 (attendance, on-site registration, no-show list) is not described.
**Why it matters**: The customer's admins and the acceptance team will use these labels to find screens and to reference defects (`defects.md` ties items to UC/§17, but screen codes are the shared vocabulary). Wrong codes in a handover document are a trust and acceptance problem, and the rating recalculation flow (a critical, audited action) is undocumented.
**Suggested fix**: Re-derive the section list from TZ §6 A02–A12 one to one, add the A09 rating and A07 attendance flows, and keep venues as a sub-item of A06. Have a second person check against the TZ table.

## Medium

### M1. `DemoUsersService` has no environment guard and is exported in the production DI graph, `apps/server/src/modules/auth/application/demo-users.service.ts:14`, `auth.module.ts:62-71`, `auth/index.ts:4`

**Problem**: `ensureByTelegramId` inserts an `active` user for any `telegram_id` with no `APP_ENV` check, and the service is provided and exported by `AuthModule` in the production API and worker. The docblock says the CLI "must already pass" the allow-list. `MembershipService.ensureGrantedForDemo` does enforce `local|staging`, so the two demo primitives are inconsistent. `RoleGrantService.insertGlobalAdmin` (used by the seed to grant `superadmin`/`admin`) is likewise unguarded and unaudited, but that one is pre-existing.
**Why it matters**: There is no HTTP path to it today, so it is not exploitable, but any future import (or a mistaken injection) can mint users bypassing Telegram verification. The AGENTS rule is that the server, not the caller, enforces the production restriction.
**Suggested fix**: Inject `ConfigService` and refuse unless `APP_ENV ∈ {local, staging}` (same code and shape as `ensureGrantedForDemo`), with a unit test. Consider registering the service only when not production, or keeping it out of the `auth/index.ts` public surface behind a seed-only module.

### M2. CLI production guard fails open and relies on a thin deny-list, `apps/server/src/db/seed/demo/guards.ts:3-45`, `guards.test.ts`

**Problem**:

- Unset or blank `APP_ENV` is treated as `local` (`?? "" … || "local"`), so a shell without `APP_ENV` passes the first gate. This mirrors the `env.ts` default but is the wrong default for a destructive-ish tool.
- The DB host check is a deny-list (`/prod/i`, a few cloud suffixes). Hosts such as `db`, `postgres`, `10.0.0.5` or `pg.club.example` pass. Spec AC-3 asks for a documented pattern list; none is documented in `demo-data.md`.
- `/prod/i` also blocks legitimate staging names such as `product-staging-db`.
- Tests cover 4 cases only. Missing: unset or blank `APP_ENV`, mixed case, invalid URL, each host pattern, `production` host with `APP_ENV=staging`.

**Why it matters**: The guard is the single control between the CLI and a production database (the membership check only covers one of the writes, and only if the process env says production). Fail-open defaults and deny-lists are the classic way these guards get bypassed.
**Suggested fix**: Require `APP_ENV` explicitly (refuse when unset), prefer an allow-list of DB hosts (localhost, 127.0.0.1, compose service names, an explicit `DEMO_SEED_DB_HOST_ALLOW` for staging), document the rules in `demo-data.md`, and extend the test table.

### M3. Applicant path from AC-3 is not implemented but the doc says it is, `apps/server/src/db/seed/demo/dataset.ts:90-96`, `main.ts`, `docs/handoff/demo-data.md:19`

**Problem**: The AC asks for "at least one applicant path if tables allow". `demo_applicant` (9000000012) is created as a bare `users` row: no invite, redemption or application is written, and the loop skips it (`if (!person.membership) continue`). `demo-data.md` states "один путь кандидата без одобрения".
**Why it matters**: UC01/S03/S05 and A03 cannot be demoed on seeded data, and the doc over-claims.
**Suggested fix**: Create a draft or submitted application through the `applications` and `invites` public APIs, or change the doc and AC to say only a candidate user exists (record as Assumed in the spec).

### M4. Rated-event block is not atomic or resumable and swallows errors by message regex, `apps/server/src/db/seed/demo/main.ts:138-253`

**Problem**: Idempotency is by event title. `events.create` runs first; if any later step fails (register, `putGames`, `submit`, `publish`, `complete`), a re-run sees the title in `knownTitles` and skips the whole block, leaving a half-built "completed" tournament with no rating protocol and `ratedEventId: null` in the output. The register loop ignores errors whose message matches `/already|duplicate|conflict/i`, which also masks capacity or other conflict errors. The upcoming and draft events are time-relative to "now" and are never refreshed on re-run (they go stale).
**Why it matters**: The spec requires an idempotent re-run. A single transient failure on staging makes the dataset permanently inconsistent until the DB is wiped. `verify.md` records a single successful run, not a second run.
**Suggested fix**: Resume by state (check the event's status or tournament published state) rather than by title only, narrow the swallowed error to specific codes, and add a re-run check to verification (run twice, compare counts).

### M5. Seed boots the whole API graph and may drain real notifications, `apps/server/src/db/seed/demo/main.ts:30-33`, 60-110, 170-203

**Problem**: `NestFactory.createApplicationContext(AppApiModule)` runs module init hooks, including outbox, reminder and rating pollers that are enabled when `APP_ENV=local` (they read `APP_ENV`). The seed emits many outbox rows (`membership.granted/suspended/terminated`, event publish, registrations). Under `APP_ENV=staging` with a real bot token, `membership.suspended|terminated` handlers cancel registrations and attempt Telegram sends and optional chat kicks for fake ids `9000000009/10`. Under `local` the same pollers run inside the CLI process.
**Why it matters**: Side effects on a shared staging bot (error noise, retries, possible club-chat kick calls with `TELEGRAM_CLUB_CHAT_ID`) and non-deterministic ordering with the seed's own direct `rating.onTournamentPublished` call (it is idempotent via `rebuildAll`, but double work). I did not run this against a real bot; treat as a risk to verify.
**Suggested fix**: Document that staging seeding should run with the bot token or webhook disabled, or have the seed set an env switch that disables pollers and Telegram clients for the CLI context. Mark demo outbox rows as acknowledged without delivery if a supported seam exists.

### M6. `DEV_SESSION_ISSUER` guidance for staging is an unauthenticated impersonation endpoint, `docs/handoff/demo-data.md:25-40`, `admin-guide.md:10`

**Problem**: The doc tells the customer to enable the issuer on staging and call `POST /v1/dev/sessions` with `{ "telegramId": 9000000001, "client": "admin" }`. The controller is `@Public()`, accepts **any** positive `telegramId` (it creates users on the fly), and issues an admin client session. On a publicly reachable staging host this gives anyone a superadmin session (and works for real IDs in `SUPERADMIN_TELEGRAM_IDS`).
**Why it matters**: AGENTS: staging must behave like production, and identity must come only from verified Telegram data. The spec mandates the issuer, but the docs give no warning, no network restriction, and no "turn off after the demo" step.
**Suggested fix**: Add an explicit warning (VPN/IP allow-list or basic auth in Caddy for staging while the issuer is on, disable immediately after demos, never with real member data). Consider restricting the controller to the reserved demo range on staging (separate follow-up, not this change).

### M7. Hygiene gate is not wired into CI or `pnpm test`, `package.json:22`, `.github/workflows/ci.yml`

**Problem**: `handoff:hygiene` is a manual script. CI runs format, lint, typecheck, test, depcruise, OpenAPI diff and gitleaks only. Spec "Failure & edge cases" says a hygiene hit fails CI.
**Why it matters**: The gate (even once fixed per H1/H2) will not run on PRs.
**Suggested fix**: Add a CI step (`pnpm handoff:hygiene`), or call it from a Vitest test.

### M8. `licenses:report` is not "production only" and is host-specific, `scripts/licenses-report.mjs:30-37`, `docs/handoff/licenses.md`

**Problem**: `pnpm licenses list --json` is called without a production filter. The output includes `eslint`, `prettier`, `husky`, `turbo`, `typescript`, `vitest`, yet the file is titled "Generated production dependencies" and AC-4 says production deps. The list is also generated on the author's OS: it contains `@img/sharp-win32-x64` (Apache-2.0 AND **LGPL-3.0-or-later**) twice and would list linux binaries instead on the deploy host. The LGPL libvips binaries (sharp) are a notable item for the customer's legal reviewer and are not called out. The footer date changes every run (diff noise).
**Why it matters**: Wrong scope in a legal artifact; platform-dependent output makes it non-reproducible and under-reports Linux-only packages.
**Suggested fix**: Pass `--prod` (and `-r` if needed for all workspaces), generate in CI on Linux or filter `@img/sharp-*` platform variants to one canonical row, add an LGPL note for sharp/libvips, drop the timestamp or keep it only when content changes.

### M9. Test adequacy gaps against the spec's Critical tests, `apps/server/src/db/seed/demo/dataset.test.ts:16-21`, `handoff-pack.test.ts`

**Problem**:

- `DEMO_NAME_ALLOWLIST` is derived from `DEMO_PEOPLE` (`DEMO_PEOPLE.map(p => p.displayName)`), so the test "allowlist matches display names" is a tautology and proves nothing about "seed uses only allowlisted fictional names".
- `handoff-pack.test.ts` checks that files exist and one regex per area. Not covered: index links and legal/go-live content (AC-1), defects severities and required fields (AC-5), `third-parties.md` and `licenses.md` non-empty (AC-4), per-UC completeness beyond `UCnn-AC1`, BR01–BR18 enumeration (a single `BR01–BR18` string match).
- `main.ts` (the seed itself) and `DemoUsersService` have no tests; there is no idempotency (second run) test.

**Why it matters**: Spec marks Test signal `configured`; the listed Critical tests are partially absent.
**Suggested fix**: Hand off to `/test`: pin the allowlist as an independent literal set and assert it equals the people, add the missing doc assertions, and add one integration run of the seed against a test DB (run twice).

## Low

### L1. Seed writes role grants without audit, `main.ts:62-77`, 202-206

`roles.insertGlobalAdmin` and `roles.assignEventOrganizer` are called directly; the production path (`AdminRolesService.assign`, `EventsService.assignOrganizer`) writes `ROLE_ASSIGN` audit entries. AGENTS requires critical actions in the audit log. Prefer the facade services that audit, or document that seed roles are intentionally unaudited.

### L2. Seed CLI holds the raw `DB` handle, `main.ts:44`, 85-90

The CLI opens `db.transaction` itself to pass `tx` into `ProfileSeedService`. Writes still go through the owning service, but the entry point owns a transaction across module boundaries. Prefer a profiles facade method that opens its own transaction.

### L3. `seed:demo` how-to is local-only, `apps/server/package.json:16`, `demo-data.md`

The script runs `pnpm run build` then `node --env-file=../../.env`. On a staging VPS running Docker images (no pnpm, no repo `.env`) this does not work, and `demo-data.md` has no staging procedure (compose exec or one-off container). Document it, and consider `--env-file-if-exists` for container use.

### L4. Hygiene prefix filter drops real names, `scripts/handoff-hygiene.mjs:92-99`

The skip regex `^(…|Не|Для|…)` has no word boundary, so any candidate beginning with "Не" or "Для" (for example "Нестор …") is discarded. Names in inflected forms and Latin transliterations are also missed by exact `includes`. Scope is narrower than the spec (only `apps/server/src/db/seed`, not `apps/server/src/**/*seed*` or `**/fixtures/**`).

### L5. Secret scan in hygiene is narrow, `scripts/handoff-hygiene.mjs:134-145`

Only a PEM header (not `EC PRIVATE KEY`) and `TELEGRAM_BOT_TOKEN=<digits>:<…>` are checked, only under `docs/handoff`. `docs/acceptance` is not scanned; `AGE-SECRET-KEY-`, S3 secret keys and VAPID private keys are not matched. Repo-wide gitleaks in CI covers most of this, so this is defence in depth, but the patterns are not documented as AC-7 requires ("gitleaks or documented secret patterns").

### L6. Small code and copy issues

- `demo-users.service.ts:28-30`: update sets `lastLoginAt: existing[0].lastLoginAt` (a no-op write); simply skip updating when nothing changes.
- `licenses-report.mjs:21`: typo "Неправите" (should be «Не правьте»); `spawnSync(..., { shell: true })` is unnecessary.
- The "completed" rated event is created with `startAt = now + 2h` and completed immediately, so a "completed" event has a future start date in the UI.
- `membership.service.ts:48-68`: `ensureGrantedForDemo` writes `applicationId: "demo-seed:<userId>"` into audit metadata, which is fine, but a comment explaining the sentinel would help readers.

## Notes

- Secrets in docs: none found. `run-local.md` uses `TELEGRAM_BOT_TOKEN=...` placeholders only; demo `telegram_id`s and usernames are fictional. No dump markers in `docs/handoff`.
- AGENTS and spec compliance: no new Nest module; the seed is a CLI entry; `pnpm depcruise` passes with the seed importing only module `index.ts` surfaces. Strings are in Russian in docs; names in code are English.
- The seed ships inside the production build output (`dist/db/seed/demo/main.js`). It is protected only by runtime guards, which is why M1 and M2 matter.
- `docs/handoff/design.md` correctly discloses that `docs/design/references/` holds third-party screenshots with real people and that the customer accepts this; note that handing the repository to the customer transfers those images (personal data under 152-ФЗ). The Assumed in the spec covers it, but it needs the customer's explicit sign-off before the act.
- `docs/handoff/dry-run-log.md` is a blank template by design; AC-1 is satisfied structurally but not evidenced by a real dry run.
- AC coverage summary: AC-1 mostly met (see H3 for the admin guide); AC-2 met; AC-3 met except applicant path (M3) and re-run evidence (M4); AC-4 files exist but `licenses.md` scope is wrong (M8); AC-5 met (40 stable UC IDs counted, §17 bullets present, BR01–BR18 as one line); AC-6 met; AC-7 not truly met (H1, H2, M7).

## Strengths

- Seed goes through Nest application services (`DemoUsersService`, `MembershipService`, `VenuesService`, `EventsService`, `TournamentsService`, `RatingService`), with rating as the only protocol writer, and the dependency map stays clean (`pnpm depcruise` green).
- Two independent production refusals: CLI allow-list on `APP_ENV` plus a server-side `ForbiddenException` in `MembershipService.ensureGrantedForDemo`, both unit tested for production.
- Reserved non-real `telegram_id` range, fictional names and addresses clearly marked "вымышленный адрес", no photos.
- Handoff docs link to `docs/ops` instead of duplicating runbooks; `TODO(customer)` placeholders are greppable; Q01/Q33/Q17/Q21 blockers and the Q18 Figma deviation are stated honestly rather than hidden.
- UC checklist has stable per-condition IDs mapped to the TZ §7 conditions; the defects template includes severities that match AC-5 and the "no act while critical/high open" rule.

## Test coverage

Passing: `guards.test.ts` (4), `dataset.test.ts` (2), `handoff-pack.test.ts` (4), `membership.service.test.ts` (6, including the production refusal and the local grant path for `ensureGrantedForDemo`).

Gaps: seed `main.ts` is untested (no idempotent second run, no partial-failure case); `DemoUsersService` untested and unguarded; guard tests miss unset `APP_ENV`, invalid URL and most host patterns; the allowlist test is tautological; index-link, defects-template and third-parties assertions from the spec's Critical tests are not implemented; the hygiene script itself has no tests, which is how the empty candidate set and link regex bug went unnoticed.
