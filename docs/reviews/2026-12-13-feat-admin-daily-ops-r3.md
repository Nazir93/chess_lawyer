# Review, feat/admin-daily-ops (round 3), 2026-12-13

**Reviewed by**: Claude Opus 5.5 (author on Grok / Composer)
**Scope**: 222 files (138 tracked + 84 untracked), branch vs `main` (merge base `53b8b8d2`), including uncommitted work. Focus: feature 73 / spec 0072 admin desk and the server routes it calls, plus a pass over the security-relevant branch changes (Mini App initData, admin password login, session cookie choice, files upload policy). Brand assets, web PWA screens, trainers, CSS and staging scripts were skimmed, not reviewed line by line.
**Verdict**: Changes requested

## Summary

Both round-2 issues are fixed. `POST /v1/checkin/verify` no longer has `@Can(AdminClientPolicy, "adminSession")`, so the Mini App S17 scanner works again. `listParticipants` now returns the dense waitlist rank and the required `userId`, and a service test asserts tickets `[2, 5, 6]` become `[1, 2, 3]`. Nearly every round-2 minor is also closed, and the desk logic now lives in small pure modules with tests.

There are no blockers. One new major sits outside the desk but on the branch: the Mini App client now strips the signed Telegram `initData` down to a fixed key allowlist. That works today, but it will break every Mini App login the day Telegram adds a signed field. The remaining items are minor: a new module edge that isn't in the 0001 dependency map, an admin CSP that is report-only even though spec 0072 relies on it, deleted crypto tests, a few password-login hardening gaps, and `format:check` red on the working tree.

## Prior findings, re-checked

| Round-2 finding                                                                                                                    | Status                                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 🔴 `adminSession` on `POST /v1/checkin/verify`                                                                                     | **Fixed**: the controller has no `@Can`; the service-level `checkin.verify` matrix check still applies                              |
| 🟠 Raw waitlist tickets on the desk                                                                                                | **Fixed**: `displayWaitlistPosition` with `findWaitlistedPeersByEvents`, only fetched when a waitlisted row exists; tested          |
| 🟡 CSV `'@` prefix, missing `\t` / `\r` guard                                                                                      | **Fixed**: handle exported without `@`, guard covers `= + - @ \t \r`; `checkin-csv.test.ts`                                         |
| 🟡 Contact fill discarded by a newer refresh                                                                                       | **Fixed**: contacts always merge; the generation guard only protects participants and labels; `cancelled` / `offer_expired` skipped |
| 🟡 Role clamp only on `hashchange`                                                                                                 | **Fixed**: `clampNavSection` on initial state and in the handler, `replaceState` to `#/dashboard`; tested                           |
| 🟡 Back from `#/events/:id` leaves the panel open                                                                                  | **Fixed**: `setCheckinEventId(focusEventId ?? null)`                                                                                |
| 🟡 Organizers see admin-only row actions                                                                                           | **Fixed**: every action except «Явка» is gated by `canManage`                                                                       |
| 🟡 BR editor: emptied number becomes 0                                                                                             | **Fixed** (empty is a field error). Shape duplication **not fixed** (Minor below)                                                   |
| 🟡 `ContentPage` hard-coded samples                                                                                                | **Fixed**: `admin.contentSample.*` keys                                                                                             |
| 🟡 Dossier load race                                                                                                               | **Fixed**: `cancelled` flag, and `detail` cleared on id change                                                                      |
| 🟡 Checkbox enabled for `offered` / `no_show`                                                                                      | **Fixed**: enabled only for `registered`                                                                                            |
| 🟡 Audit controller untested                                                                                                       | **Fixed**: no insert on GET, 422 codes for `from` / `to`; `excludeDefaultAuditRead` extracted and tested                            |
| 🟡 Desk logic without tests                                                                                                        | **Fixed**: `toCheckinCsv`, `collectActiveMemberPages` (cursor, error passthrough, cap), `listParticipants`                          |
| ⚪ `revokeObjectURL` immediately after click                                                                                       | Fixed (`setTimeout`)                                                                                                                |
| ⚪ `JOURNAL_ACTIONS` lacks `AUDIT_READ`                                                                                            | Fixed                                                                                                                               |
| ⚪ Others (organizer label fallback, 40-page cap, `file-preview` leak, dynamic import, `/broadcasts/test` throttle, files comment) | Still present, see Nits                                                                                                             |

## Major

### 🟠 Mini App client rewrites signed initData to a fixed key allowlist, `apps/web/src/platform/telegram/init-data.ts:19-49,72`

**Problem**: `sanitizeInitData` keeps only the 11 keys in `INIT_DATA_KEYS` and drops everything else. It runs on every source, including `Telegram.WebApp.initData` from the SDK (`:72`), which Telegram already delivers as the exact signed string. The server's bot-token HMAC covers every field except `hash`; this branch fixes that on the server by keeping `signature` (`verify-init-data.ts:49-52`). So any genuine signed field missing from the client allowlist is silently removed before the request, and the server answers `initdata_invalid`.

**Why it matters**: Telegram adds initData fields from time to time. `signature` itself arrived with Bot API 8.0, and this branch just fixed the login outage it caused. The next new field will lock every member out of the Mini App until a web deploy ships and Telegram clients drop their cached bundle. The only fallback is the bot handoff link. The tests pin the allowlist behaviour, so CI will not catch it.

**Suggested fix**: Pass the SDK `initData` through untouched. For the two location-hash paths, use a denylist: drop only keys that start with `tgWebApp` and keep everything else. That targets the actual pollution without dropping signed fields. Replace the allowlist test with one showing that an unknown key such as `foo=1` survives sanitizing.

## Minor

### 🟡 New `events → rating` module edge is not in the 0001 dependency map, `apps/server/src/modules/events/events.module.ts:27`, `events.service.ts:14,60`

**Problem**: `EventsModule` now imports `RatingModule` (via `forwardRef`) so `enrichNoShowRows` can read ratings. The 0001 map (`docs/specs/0001-stack-and-architecture/index.md:152`) does not list `rating` among the allowed dependencies of `events`. The established pattern for this exact need is a port bound in `home`: `STANDINGS_RATING_PORT` → `RatingReadService` for tournaments, and `MEMBER_RATING_PORT` for profiles. There is no real cycle (`rating` doesn't import `events`), so the `forwardRef` only hides the structure. `depcruise` stays green because it only enforces `index.ts` imports and cycles, not the map.
**Suggested fix**: Inject a rating read port in `events`, bound in `home` like the standings port, and drop the `RatingModule` import and the `forwardRef`. Otherwise, add the edge to the 0001 map through `/architect`.

### 🟡 Spec 0072 relies on an admin CSP that is report-only, `infra/caddy/Caddyfile.production:61` (also `Caddyfile.staging:55`, `Caddyfile.staging.sslip:104,150`)

**Problem**: The 0072 security model says invite plaintext in `sessionStorage` is acceptable because the desk relies on the existing admin CSP. Every admin host only sends `Content-Security-Policy-Report-Only`, so nothing blocks an injected script from reading `lcc.admin.inviteLinks`. The policy also lacks `img-src blob:`, so the day it is enforced, the venue and event cover previews (`URL.createObjectURL` in `lib/file-preview.ts`) will break.
**Suggested fix**: Add `blob:` to the admin `img-src`, confirm the report stream is clean on staging, and switch the admin host to an enforced `Content-Security-Policy`. Or record in 0072 that the protection is report-only for the pilot.

### 🟡 MFA crypto lost its negative tests, `apps/server/src/modules/auth/domain/mfa-crypto.test.ts`

**Problem**: The rewrite deleted "rejects a wrong key length" and "fails decrypt when ciphertext is tampered". `parseMfaEncryptionKey` also changed (a new hex branch), so the code the deleted tests guarded now has less coverage.
**Suggested fix**: Restore both tests. Also add a case showing that a 63-character or non-hex 64-character string still goes through the base64 length check.

### 🟡 Password login hardening gaps, `apps/server/src/modules/auth/application/admin-auth.service.ts:96-131,218-235`

**Problem**: This is spec 0064 (Assumed), outside feature 73, but it ships on this branch:

- The lockout is IP-only (`assertNotLocked(null, ip)` / `bumpFail(null, ip)`), so guessing one login from rotating IPs is never throttled. TOTP mitigates the impact.
- `lastLoginAt` is written after the password step, before MFA succeeds.
- The bootstrap re-hashes and overwrites the password from env on every API boot (and on every worker boot, if `AuthModule` loads there).
- No service test covers `loginPassword`: unknown login with the dummy hash, wrong password, blocked account, non-admin account.

**Suggested fix**: Add a per-login fail counter scope next to the per-IP one. Move the `lastLoginAt` write to the MFA verify step. Make the bootstrap skip when a credential row already exists, unless a rotate flag is set. Add the four service tests.

### 🟡 BR field shapes are still hand-copied in the client, `apps/admin/src/features/audit/BusinessRuleEditor.tsx:12-163`

**Problem**: This is carried over. The keys match the server's `business-rules.schema.ts` today, but AC-5 says the shapes come from schemas in `packages/contracts`. The client also accepts non-integers (`1.5`) and zero or negative values, which the server rejects with a generic error.
**Suggested fix**: Move `brValueSchemas` (or a field-kind descriptor) to `@lcc/contracts`, derive `RULE_META` from it, and `safeParse` on the client so the exact field shows the error.

### 🟡 `format:check` is red on 42 changed files

**Problem**: `pnpm format:check` (a CI step) flags 42 files, all changed on this branch. Among them are `CheckinPanel.tsx`, `EventsPage.tsx`, `AdminShell.tsx`, `events.service.ts` and `packages/i18n/src/index.ts`. They are all uncommitted, so lint-staged should format them at commit time, but only if every file is staged through the hook.
**Suggested fix**: Run `pnpm prettier --write` on the changed set before committing, then re-run `pnpm format:check`.

## Nits

- ⚪ `apps/web/src/platform/telegram/init-data.ts:37-49`: separate from the Major, re-serialising through `URLSearchParams.toString()` re-orders keys and re-encodes values. That is harmless only because the server re-parses. Passing the raw string avoids depending on that.
- ⚪ `apps/server/src/modules/notifications/application/broadcast.service.test.ts:109`: `insertChain.values.mock.calls[0]?.[0]` fails a full `tsc` (TS2493, because `vi.fn(() => …)` has no params). CI typecheck excludes tests so it stays green; type the mock as `vi.fn((_v: unknown) => …)`.
- ⚪ `apps/admin/src/features/events/checkin-csv.ts:31`: `checkedInAt` is exported as a UTC ISO string. Door staff will read it as local time; use a local timestamp or name the column `checkedInAtUtc`.
- ⚪ `apps/admin/src/features/events/CheckinPanel.tsx:71-90`: two overlapping refreshes both fetch the same missing contacts, because `contactsRef` is only updated after `Promise.all`. Track in-flight `memberId`s.
- ⚪ `apps/admin/src/features/events/CheckinPanel.tsx:378`: an organizer who isn't registered still shows an 8-character UUID prefix (carried over).
- ⚪ `apps/admin/src/features/events/EventsPage.tsx:551`: «Завершить» has no confirm, yet it turns every remaining `registered` row into `no_show` (BR11). This predates the branch, but the desk now makes it a one-click neighbour of «Явка».
- ⚪ `apps/admin/src/features/members/page-active-members.ts:30`: the 40-page cap still truncates silently at 2000 members (carried over).
- ⚪ `apps/admin/src/lib/file-preview.ts:21-24`: if cleanup runs while `res.blob()` is pending, the object URL created afterwards is never revoked (carried over).
- ⚪ `apps/admin/src/features/auth/AdminGate.tsx:46,145`: the dynamic `import()` of `invite-links-storage` is unnecessary (carried over).
- ⚪ `apps/server/src/modules/notifications/http/admin-broadcasts.controller.ts:26`: `/broadcasts/test` has no throttle, so a double click sends twice (carried over).
- ⚪ `apps/server/src/modules/files/http/files.controller.ts:27`: the comment says `/v1/profile/avatar`; the route is `/v1/me/avatar` (carried over).
- ⚪ `apps/server/drizzle/0005_admin_credentials.sql`: no `meta/0005_snapshot.json` (0004 is missing too), so the next `db:generate` diffs against the 0003 snapshot and re-emits both changes.
- ⚪ `infra/scripts/staging-admin-password-deploy.sh:39`: the smoke prints 160 characters of the login response, which includes the enrollment or MFA token, to the deploy log.

## Strengths

- The server initData fix is correct and well pinned: only `hash` is excluded, `signature` stays in the check string, and a test proves that appending a `signature` to data signed without one is rejected.
- The round-2 fixes were done properly, not just patched over. Dense rank reuses the same store query and domain function as the member paths and is only fetched when needed. The CSV, paging and hash/clamp logic were pulled into pure modules (`checkin-csv.ts`, `page-active-members.ts`, `admin-location.ts`), each with focused tests.
- `POST /v1/files` is narrowed to `kind=venue` behind `adminSurface` + `filesUploadVenue`, and avatars must go through `/v1/me/avatar`. That shrinks the upload surface. The session store's revoke-then-insert now runs in one transaction, which removes the unique-index race.

## Test coverage

Runs:

- `@lcc/admin` vitest: 6 files, 24/24 pass. `@lcc/admin` `tsc --noEmit`: clean.
- Server vitest for `events`, `audit`, `notifications`, `profiles/domain` and `auth/domain`: 34 files, 162/162 pass. Server `typecheck` (`tsconfig.build.json`): clean. A full `tsc` including tests has one error (see Nits).
- `pnpm depcruise`: no violations. `pnpm format:check`: 42 files flagged.

Covered: participants dense rank and `userId`; the CSV builder (no phone, no `'@`, formula guard); active-member paging; hash parsing and role clamp; the audit GET making no write and rejecting bad dates; the broadcast test recipient; the consumer `onlyUserIds` branch; catalog Telegram masking for admins; initData `signature` handling.

Not covered:

- The `POST /v1/checkin/verify` controller with a `miniapp` organizer session. The round-2 blocker would still ship without a failing test; add a controller or e2e test.
- `AdminAuthService.loginPassword` paths.
- The MFA crypto tamper and wrong-length cases (deleted).
- Client `sanitizeInitData` with an unknown signed key.
- `BusinessRuleEditor` coercion.
