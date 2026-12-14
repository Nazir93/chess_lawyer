# 0072. Admin desk for pilot evenings

**Date**: 2026-12-13
**Status**: Accepted
**Supersedes**: [0066](../0066-admin-attendance-desk/index.md), [0067](../0067-admin-member-dossier/index.md), [0068](../0068-admin-invites-desk/index.md), [0069](../0069-admin-human-forms/index.md), [0070](../0070-admin-tournaments-comms/index.md), [0071](../0071-admin-security-ux/index.md)

## Summary

This decision closes the pilot evening admin desk as one GA contract. Staff run check in, member lookup, invites, settings, rating, and broadcasts from the existing NestJS admin API and React admin app without inventing new micro Assumed specs. Telegram may appear on the desk when the catalog already allows it; phone numbers stay off the desk. Waitlist stays automatic FIFO. Member detail is a composition of membership and catalog reads, not a new notes or dues schema. Swiss pairing, broadcast audience segments, and dues or notes tables stay Deferred.

## Requirements

**User stories**:

- As an organizer at the evening desk, I want check in with clear names and Telegram when policy allows, so I can seat people without leaving the panel.
- As a club admin, I want member search and a readable dossier, so I can answer status questions without raw JSON.
- As a club admin, I want invite issue with one time copyable links, revoke, and lead invite, so onboarding stays operational.
- As a club admin, I want typed business rule forms and member pickers, so I do not paste UUIDs for everyday work.
- As a club admin, I want a rating leaderboard, a broadcast test to myself, event duplicate, and hash URLs, so daily ops fit one browser session.

**Acceptance criteria** (the contract):

- **AC-1**: Opening «Явка» focuses the check in panel for that event. Staff check in by registration id or membership number, register onsite, see waitlist positions (read only, no manual promote), and export the current rows as CSV. Individual no_show is not a separate write; it lands on event `complete` (BR11) as today.
- **AC-2**: Check in and CSV may show Telegram when catalog masking returns `telegramUsername` (owner `visibilityFlags.telegram`; admin may read any catalog member via `canReadCatalogMember` + admin cookie, but does not bypass the telegram flag). Phone numbers never appear on the desk UI or in that CSV. Display name and membership number always remain. If catalog is unavailable, check in still works with name and membership number only.
- **AC-3**: Members list supports status filter plus client search by display name or LCC number on the loaded page (load more stays cursor pagination; server side search is Deferred). Detail composes `GET /v1/admin/members/:id` (id = membership id) with optional catalog fields keyed by that row’s `userId`. No admin notes table and no dues schema. Suspend, restore, and terminate stay as today. Hash route `#/members/:id` opens that dossier (`id` = membership id).
- **AC-4**: Invite create (named or group) and `POST /v1/admin/leads/:id/invite` show a post issue panel with `code`, `appLink`, and `telegramLink` from the create response (server builds links from configured app origin and bot username per 0008). Plaintext secret is not re issued from the server later. Same browser tab may re copy via `sessionStorage` map keyed by invite id until revoke removes that entry or admin logout clears the map. Lead status becomes `invited` and binds `inviteId`. List supports status or kind filters, revoke with confirm, and redemption labels via catalog when allowed.
- **AC-5**: Everyday pickers use `MemberPicker` over active admin members (`valueKind` `userId` or `membershipId` per call site). Tournament recalculate picks from already listed admin events with `type=tournament` (existing list filter). Settings A11 edits known BR01–BR18 with typed forms whose field shapes come from `BusinessRuleEditor` / settings value schemas in `packages/contracts` (labels `admin.br.BRxx.*` in `@lcc/i18n`). Unknown BR codes stay read only summary, not a free JSON editor.
- **AC-6**: Rating page primary view is `GET /v1/ratings` leaderboard; ledger stays secondary. Broadcast preview returns `recipientEstimate` from active membership count. Full send uses server idempotency key. `POST /v1/admin/broadcasts/test` ignores any client recipient list; server always sets `onlyUserIds` to the actor. Event duplicate prefills create as a new draft: copies type, venue, title (with copy suffix), capacity, description, freePlayAfter, tournament fields; clears `startAt` and `cutoffAt`; does not copy organizers or results. Event cover shown in admin is the venue `coverFileId` (authenticated file preview); no separate per event cover upload. Venue form supports cover upload and authenticated preview (file kinds and size limits from 0013).
- **AC-7**: Admin shell uses hash routes (`#/section`, `#/audit/erasure`, `#/events/:id`, `#/results/:id`, `#/members/:id`). `GET /v1/admin/audit` does not write `AUDIT_READ` on list; default journal excludes historical `AUDIT_READ` unless filtered. Erasure tab shows RU statuses and existing patch actions (workflow UI; full anonymization pipeline stays out of scope). Nav badges and clickable dashboard KPIs deep link into the matching sections. RU status labels live in `@lcc/i18n`.
- **AC-8**: Out of this feature (Deferred, not AC): Swiss or round robin auto pairing and Buchholz; broadcast audience segments and scheduled send; admin notes or dues schema; forensic full UUID filters remaining on the audit journal; full erasure anonymization beyond status workflow.

## Decision

**Chosen option**: Option 1: Ratify one composed desk on the live stack (fix in place).

One GA spec supersedes Assumed 0066 through 0071. The desk thickens the existing admin modules and contracts; it does not add a parallel admin DTO layer or new PII tables for the pilot.

**Implementation skills**: `nestjs-feature` (`jsmastery-pro/skills`, `.agents/skills/nestjs-feature/`) · `develop` (`jsmastery-pro/skills`, `.agents/skills/develop/`) · `tdd` (`mattpocock/skills`, `.agents/skills/tdd/`) where RBAC or registration edges change

## Feature design

**Data model sketch**:

No new tables. Reuse:

- `events` / registrations / waitlist / organizers (0014–0017, 0016)
- `memberships` + catalog profile projection (0021, 0023)
- `invites` hashed codes; plaintext only at create (0008)
- `venues.coverFileId` + `files` content (0013)
- `settings` BR values (0030)
- `audit` / erasure request rows (0030, profiles erasure)
- rating leaderboard reads (0026)
- notifications broadcast outbox (0029)

**State transitions**: unchanged from existing event, membership, invite, and erasure specs. This feature does not invent new status machines.

**API surface** (reuse existing contracts; no new OpenAPI shapes for this feature):

| Endpoint                                                  | Method     | Role in desk                               | Auth                                                                    |
| --------------------------------------------------------- | ---------- | ------------------------------------------ | ----------------------------------------------------------------------- |
| `/v1/admin/events/:id/participants` (+ check in / onsite) | GET/POST   | AC-1, AC-2                                 | admin cookie + MatrixPolicy (TZ 3.2; organizer only on assigned events) |
| `/v1/catalog/members/:userId`                             | GET        | Telegram and dossier fields                | admin cookie + `profilesReadCatalog`; mask per `catalog-visibility`     |
| `/v1/admin/members`, `/v1/admin/members/:id`              | GET        | list, dossier core (`:id` = membership id) | admin cookie + RBAC                                                     |
| `/v1/admin/invites` (+ revoke)                            | POST/PATCH | issue and revoke; create returns links     | admin / superadmin per matrix                                           |
| `/v1/admin/leads/:id/invite`                              | POST       | lead invite → `invited` + links            | admin / superadmin per matrix                                           |
| `/v1/admin/members` (status filter)                       | GET        | MemberPicker active members                | admin cookie + RBAC                                                     |
| `/v1/admin/settings/business-rules`                       | GET/PATCH  | typed BR forms                             | settings rights (admin+)                                                |
| `/v1/ratings`                                             | GET        | leaderboard                                | existing ratings auth                                                   |
| `/v1/admin/broadcasts/preview`, `/test`, `/`              | GET/POST   | preview, test, send                        | admin+; test forces actor only on server                                |
| `/v1/files`, `/v1/files/:id/content`                      | POST/GET   | venue cover + blob preview                 | file rights (0013)                                                      |
| `/v1/admin/audit`, `/v1/admin/erasure-requests`           | GET/PATCH  | journal; erasure workflow UI               | superadmin (as today)                                                   |
| Dashboard KPI endpoints (existing)                        | GET        | nav badges and deep links                  | as today                                                                |

**Value sourcing**:

| Action                       | Value produced / displayed                                | Source                                                                                                                                                                                           |
| ---------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Check in row label           | displayName, membership number                            | participants admin DTO (0017)                                                                                                                                                                    |
| Catalog join for a row       | `userId`                                                  | participant / membership DTO field used to call catalog                                                                                                                                          |
| Check in Telegram            | `@telegramUsername` or empty                              | `maskCatalogFields`: shown only if owner `visibilityFlags.telegram`; admin bypasses profession only, not telegram                                                                                |
| Check in phone               | never                                                     | decided here (AC-2)                                                                                                                                                                              |
| Attendance CSV               | client CSV of currently loaded participant rows           | columns: membershipNumber, displayName, telegram, status, waitlistPosition, checkedInAt; UTF-8; comma; filename `checkin-{eventId8}.csv`; no server audit write in this feature (pilot tradeoff) |
| Waitlist position            | dense rank                                                | waitlist API (0016)                                                                                                                                                                              |
| Waitlist promote             | absent                                                    | decided here                                                                                                                                                                                     |
| Onsite / check in edges      | membership number match, capacity, idempotent re check in | existing events / 0017 behaviour (no new rules)                                                                                                                                                  |
| «Явка» deep link             | open check in panel                                       | `#/events/:eventId` + focus panel (not a separate route)                                                                                                                                         |
| Member route id              | membership id                                             | `#/members/:id` → `GET /v1/admin/members/:id`                                                                                                                                                    |
| Dossier catalog extras       | profession, specialization, telegram, rating, about       | catalog detail for membership.`userId`                                                                                                                                                           |
| Invite links                 | code, appLink, telegramLink                               | invites create / lead invite response (server: app origin + bot username config from 0008)                                                                                                       |
| Invite re copy map           | per invite id → {code, appLink, telegramLink}             | `sessionStorage` key `lcc.admin.inviteLinks`; clear entry on revoke; clear map on logout                                                                                                         |
| Lead after invite            | status `invited`, `inviteId`                              | `POST /v1/admin/leads/:id/invite`                                                                                                                                                                |
| BR labels and field kinds    | typed controls                                            | `BusinessRuleEditor` schemas + `admin.br.BRxx.*` i18n; values from settings API                                                                                                                  |
| MemberPicker value           | `userId` or `membershipId`                                | prop `valueKind` at each call site (organizers/roles → userId)                                                                                                                                   |
| Event duplicate fields       | see AC-6                                                  | client prefill from `GET` event detail                                                                                                                                                           |
| Broadcast preview count      | recipientEstimate                                         | `MembershipService.countActive`                                                                                                                                                                  |
| Broadcast test recipient     | actor user id only                                        | `BroadcastService.sendTest` sets `onlyUserIds: [actorId]` (ignore client)                                                                                                                        |
| Broadcast full send de dupe  | one logical send                                          | server idempotency key on send                                                                                                                                                                   |
| Event / venue cover bytes    | image                                                     | venue `coverFileId` → `/v1/files/:id/content`; limits from 0013                                                                                                                                  |
| Nav badge counts             | pending apps / leads / etc.                               | existing dashboard KPI payload; deep link hash + filter as today                                                                                                                                 |
| Erasure statuses and patches | RU labels + allowed transitions                           | existing profiles erasure API / i18n (0030 lineage); no new states here                                                                                                                          |
| Audit GET side effect        | none (no AUDIT_READ write)                                | decided here; session scoped read audit Deferred                                                                                                                                                 |
| RBAC who may act             | role × action                                             | TZ 3.2 via existing `MatrixPolicy` (not reinvented in this spec)                                                                                                                                 |

**Key invariants**:

- Desk never collects or shows phone for attendance.
- Waitlist has no admin promote write in this feature.
- Invite plaintext is not stored server side for re read.
- Broadcast test recipient is enforced on the server, not the client.
- Module writes stay inside existing module tables; admin React stays in `apps/admin/src/features/*`.
- Strings only in `@lcc/i18n`.

**Security model**:

- Admin `__Host-lcc_admin` cookie session; server RBAC (`MatrixPolicy` / TZ 3.2) on every mutating route.
- Catalog: admin may open any member detail (`canReadCatalogMember`); field mask still applies (`telegram` flag respected; profession visible to admin).
- File content preview uses the same authenticated file gate as upload.
- Broadcast test: server forces `onlyUserIds` to actor.
- Client CSV is a local export without a new audit action (accepted pilot tradeoff; server side attendance export with audit is Follow-up).
- Invite secrets in `sessionStorage` are XSS sensitive; rely on existing admin CSP and clear on logout.
- Superadmin gated surfaces (audit, erasure, members export) stay as today.

**Configuration required**:

- No new env vars. Invite link building reuses existing app origin and Telegram bot username already required by 0008 / invites module.

**Critical test scenarios**:

- Happy path: `#/events/:id` opens check in; mark attended; Telegram when flag allows; CSV has no phone → **AC-1**, **AC-2**
- Catalog down: check in still works without Telegram column data → **AC-2**
- Waitlist: positions visible; no promote control → **AC-1**
- Dossier: `#/members/:membershipId` opens composed detail; no notes or dues → **AC-3**
- Invites: create → copy links from response; reload same tab re copies from `sessionStorage`; revoke clears entry; other tab has no secret → **AC-4**
- Lead invite: `POST …/leads/:id/invite` → status `invited` + copy panel → **AC-4**
- Forms: organizer via MemberPicker; BR06 typed; no JSON textarea for known codes → **AC-5**
- Broadcast test: outbox `onlyUserIds` is actor even if client sends otherwise; preview shows estimate → **AC-6**
- Duplicate: dates empty; title suffix; organizers not copied → **AC-6**
- Shell: hash deep links; audit GET no AUDIT_READ write; erasure RU → **AC-7**
- Auth: organizer without audit rights cannot open erasure → **AC-7**

## Build plan

Approach: Tracer Bullet. Baseline already on staging under Assumed 0066–0071: CheckinPanel (Telegram column, CSV, waitlist read only), MembersPage dossier compose, invites/leads copy panels, MemberPicker, BusinessRuleEditor BR01–BR18, rating leaderboard, broadcast test (server forces actor), event duplicate, venue/event cover thumbs, hash shell, audit without AUDIT_READ write, erasure tab.

Remaining build work:

1. [x] Align check in contacts with AC-2 (Telegram flag respected; no phone; catalog failure soft). Satisfies **AC-1**, **AC-2**.
2. [x] Wire `#/members/:id` (`focusId` from AdminShell) into MembersPage dossier open state. Satisfies **AC-3**.
3. [x] Harden invite `sessionStorage` map (per invite id, clear on revoke and logout); lead invite also writes the map. Satisfies **AC-4**.
4. [x] Everyday forms already use MemberPicker / typed BR (audit forensic UUID filters stay Deferred). Satisfies **AC-5**.
5. [x] Rating board, broadcast test server force, duplicate field set, covers already on desk. Satisfies **AC-6**.
6. [x] Hash routes, audit GET, erasure RU, dashboard deep links already on desk (`#/members/:id` wired in task 2). Satisfies **AC-7**.
7. [ ] `/check verify` against AC-1…AC-7 on staging (Assumed docs already superseded). Satisfies all in scope AC.

## Migration plan

**Strategy**: no data migration needed (fix in place on the live desk).

**Phases**:

1. Spec acceptance and scope link for feature 73.
2. Close remaining UI gaps (members hash, contact and form sweeps).
3. Verify on staging against AC-1…AC-7.

**Rollback**: revert the admin (and any tiny API) commits for the gap fixes; prior Assumed behaviour remains operational.

**Risks**: catalog policy may hide Telegram for some members (expected under AC-2). `sessionStorage` invite links vanish across browsers (accepted under AC-4).

## Consequences

**Positive**:

- One deliberated GA contract replaces six Assumed micro specs.
- Pilot evenings stay operable without widening phone PII or new schema.
- `/develop` and `/check verify` have a single AC spine.

**Negative / tradeoffs**:

- Audit journal still allows raw UUID filters for forensics (Deferred polish).
- No re issue of invite secrets after the create response leaves that browser.
- Event cover stays venue inherited; per event art waits for a later feature.

**Neutral**:

- Deferred items in AC-8 may become their own scope features later (`from spec 0072`).

## Follow-up

- [ ] Enroll Deferred swiss pairing / Buchholz only when tournaments need it (`from spec 0072`)
- [ ] Enroll broadcast segments or scheduled send when ops ask (`from spec 0072`)
- [ ] Enroll admin notes or dues schema only with a ПДн and product decision (`from spec 0072`)
- [ ] Optional: humanize audit journal actor or entity labels beyond 8 character prefixes
- [ ] Optional: server embeds filtered Telegram on participant DTOs (drops per row catalog calls)
- [ ] Optional: server attendance CSV with audit action (replace client only export)
- [ ] Optional: session scoped audit read log instead of silent GET
- [ ] Optional: server side member search when pilot membership outgrows page search

## Rationale

Reasoning and options: see [rationale.md](./rationale.md).
