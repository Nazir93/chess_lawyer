# Review, feat-event-card-media (spec 0036), 2026-11-30

**Reviewed by**: claude-sonnet (author on Composer)
**Scope**: 12 entries (11 modified/untracked code + docs files, plus the untracked `docs/specs/0036-event-card-media/` folder), uncommitted vs `main`
**Verdict**: Changes requested → majors fixed on same branch (see below)

### Follow-up (same session)

- Preview query: per-event `LIMIT` + `order by created_at, id`; only `memberships.status = active`.
- Admin / organizer lists: skip `buildPreviews` (empty array).
- Deleted root curl scratch files (`session.json`, etc.).
- Web: reuse `catalog/api` `fileUrl`; dropped duplicate helper.

## Summary

The change adds `coverFileId` and a masked `participantsPreview` (cap 5) to the event list, home next-event and event detail DTOs. The server builds the preview from a new `EventStore.listRegistrationPreview` plus batch profile lookups, and `EventCard` is wired on Home, S08 and S09. The core privacy rule (a hidden catalog member leaks neither name nor avatar) is implemented correctly and has a real test. The main problems are a store query that reads every registration row and caps in JS, previews computed on admin list endpoints that don't need them, and untracked scratch files in the repo root that are not gitignored. There is also a gap between the preview and the catalog rule for non-active memberships, and the new web `fileUrl` duplicates three existing helpers.

## Major

### 🟠 Preview query loads all registrations, then caps in JS, `apps/server/src/modules/events/infra/event.store.ts:473`

**Problem**: `listRegistrationPreview(eventIds, perEvent)` selects every `registered`/`attended` row for all given events, ordered by `createdAt`, and applies the cap in a JS loop (`bucket.length >= perEvent`). `perEvent` limits only what is kept, not what is read.
**Why it matters**: `listAdmin` and `listForOrganizer` have no pagination, so they now read every registration of every event ever created on each call. Member lists (`/v1/events`, `/v1/me/events`, `/v1/home`) read all rows of the visible events. Rows grow with club history and events with large capacity. The spec Consequences section says N+1 is avoided "via batch", but it did not account for unbounded reads. This is a hot path (Home and the calendar are the most-hit screens) with NFR02/NFR13 headroom as an explicit project rule.
**Suggested fix**: Cap in SQL. Use `row_number() over (partition by event_id order by created_at, id)` in a subquery and filter `<= perEvent`, or a `LATERAL ... LIMIT` per event. Add `id` as a deterministic tie-breaker in the order.

### 🟠 Admin and organizer lists compute participant previews they don't need, `apps/server/src/modules/events/application/events.service.ts:144-175`

**Problem**: `listAdmin` and `listForOrganizer` now call `buildPreviews`, which is 1 registration query plus 3 profile queries. The spec (API surface table) scopes previews to `GET /v1/events`, `GET /v1/events/:id` and `GET /v1/home`. Admin A06/A08 lists don't show avatars. Admin mutation responses (`toDetail` at lines ~133, 180, 266, 333, 378, 413) return `participantsPreview: []`, so the same field is empty or filled depending on the endpoint.
**Why it matters**: It adds latency and DB load to unbounded admin lists for no UI benefit (see the previous finding). It also produces an inconsistent field contract, and admin callers would see names masked as «Участник клуба», which is not what an admin expects.
**Suggested fix**: Skip previews in admin and organizer lists (pass `[]` explicitly, or document the field as member-surface only). If admin views need participants, use the organizer `listParticipants` path.

### 🟠 Untracked scratch files in repo root, not gitignored, `body.json`, `detail.json`, `events.json`, `events2.json`, `headers.txt`, `home.json`, `past.json`, `reg.json`, `session.json`

**Problem**: `git status` shows these as untracked in the repo root, apparently leftovers from manual curl verification of this feature. `.gitignore` has no matching rule. I did not open them (an automated check blocked my read). `session.json` and `headers.txt` very likely contain session cookies or auth responses, and the others contain API responses with demo member data.
**Why it matters**: A `git add .` or `git add -A` would commit credentials and responses. This violates the AGENTS.md rule "Секреты ... никогда в репозитории". gitleaks may not catch a cookie value.
**Suggested fix**: Delete the files before commit, and treat any session used there as burned (revoke or let it expire). Add a rule or a scratch directory to `.gitignore`. Keep any evidence in `docs/specs/0036-event-card-media/verify.md` as prose only.

## Minor

### 🟡 Preview ignores membership status, unlike the catalog, `apps/server/src/modules/events/application/events.service.ts:1002`

**Problem**: Masking uses only `isListedInCatalog(flags)` (`showInCatalog`). The catalog rule (AGENTS profiles section) is "active membership + `showInCatalog`". `listRegistrationPreview` joins `memberships` but does not filter or return the membership status. A suspended or terminated member who kept `showInCatalog: true` stays visible by name and avatar on past events (`attended`), and on upcoming ones where registrations were not cancelled.
**Why it matters**: Spec AC-2 says "по правилам каталога", and the terminated member no longer appears in the catalog. The preview would then leak a name and photo the catalog withholds. It is also an inconsistency between two mask implementations of the same Q27 rule.
**Suggested fix**: Return the membership status from the store and treat non-active members as hidden, or add a visible-in-catalog helper owned by `profiles` that includes membership. Add a test for it.

### 🟡 Hidden label is a hard-coded Russian string in the server, `apps/server/src/modules/events/application/events.service.ts:38`

**Problem**: `HIDDEN_PREVIEW_LABEL = "Участник клуба"` is duplicated as a literal in the test. AGENTS.md says strings live in `packages/i18n` and the spec says "settings/i18n constant". Q27 is decided, so the label is fine; the location is the issue.
**Why it matters**: A future English dictionary will not cover it, and the server sends a user-facing string in a client-rendered field. This is the same label also used as a fallback when a visible member has an empty name, which blurs the semantic.
**Suggested fix**: Either return a stable contract marker (e.g. `displayName: null` or a `hidden: true` flag) and let the client localize via i18n, or share one constant with the catalog and record the decision as `Assumed` in the spec. At minimum use a distinct fallback for an empty name.

### 🟡 Duplicate `fileUrl` helper, with different behavior, `apps/web/src/features/events/api.ts:18`

**Problem**: `fileUrl` already exists in `features/catalog/api.ts:42`, `features/profile/api.ts:80` and `features/rating/api.ts:36` (null-returning, `startsWith("http")`). A fourth variant returns `undefined` and has a different relative-path rule. `HomeScreen` now imports from `../events/api.js` and aliases it as `eventFileUrl` to dodge the naming clash.
**Why it matters**: There are four implementations of the same rule that can drift, and a cross-feature import in `features/home`.
**Suggested fix**: Do not add a fourth copy. Reuse one helper (move to a shared web util or `packages/ui`) and keep `coverFromFileId` where it is.

### 🟡 Test coverage gaps for the new store query and the other surfaces, `apps/server/src/modules/events/application/events.service.test.ts`

**Problem**: See "Test coverage" below. The spec rules "only registered/attended", "cap 5" and "order by registration time" live in `EventStore.listRegistrationPreview`, which no test touches. `api.test.ts` "prefixes relative API paths with the API base" does not exercise a non-empty base, so it passes without checking the prefix.
**Why it matters**: The status filter is the privacy-adjacent part of AC-2 (waitlisted or offered people must not appear). A regression there is silent.
**Suggested fix**: Add a store-level (DB or integration) test covering status filter, cap, ordering and multiple events. Stub `VITE_API_URL` in the web test, or drop the misleading test.

### 🟡 Docs drift in scope and spec, `docs/scope/index.md:53`, `docs/scope/stage2.md:31`, `docs/specs/0036-event-card-media/index.md:4`

**Problem**: Feature 38 is `planned` in the scope index table but `building` in `stage2.md`. The spec status is still `Proposed` although all four build steps are checked. The same diff also edits unrelated scope items (36 parked, pilot 34 parked), and the new table row is not aligned with the surrounding columns. `/test` is ticked in `stage2.md` while the review item is still open, which is fine, but the status needs to be reconciled at the end.
**Why it matters**: Next-step logic is "first unchecked item", so contradictory status misleads later runs. Mixing unrelated scope edits into this change makes them hard to review or revert.
**Suggested fix**: Align the status in both scope files and set the spec status when the review is resolved. Move the 34/36 parking edit to its own change, or call it out in the commit message.

## Nits

- ⚪ `apps/server/src/modules/events/infra/event.store.ts:496`, `orderBy(asc(registrations.createdAt))` has no tie-breaker. Promoted waitlist members keep their original `createdAt` (verify), so "registration time" order may not match confirmation order.
- ⚪ `apps/server/src/modules/events/application/events.service.ts:1001`, `names.get(p.userId)?.trim() || HIDDEN_PREVIEW_LABEL` when visible; consider commenting why a missing profile (erased) falls back to the label.
- ⚪ `apps/server/src/modules/events/application/events.service.ts:698`, line is longer than the file's usual wrap; run Prettier (`pnpm format:check`).
- ⚪ `apps/web/src/features/events/api.ts:9-25`, signatures wrapped across lines unlike the surrounding code style; Prettier will settle it.

## Strengths

- The mask is applied in a single place (`buildPreviews`). Both `displayName` and `avatarUrl` are gated by the same `visible` flag, so a hidden member's avatar cannot leak while the name is masked.
- Previews are batched (one registration query plus three profile lookups per request, not per event), avoiding N+1 at the application layer.
- The `events → profiles` dependency is declared in the spec 0001 map and imports only the public `profiles/index.ts` (`isListedInCatalog`, `ProfileSeedService`), with no cycle. Domain logic stays out of controllers and React.
- The service test checks behavior (mixed visible and hidden members, exact output including `avatarUrl: null`) instead of asserting on mocks, and the default `beforeEach` mocks keep older tests valid.
- Contracts are updated in one place (`EventParticipantPreviewSchema`) and reused by list, detail and home, replacing `z.never()` cleanly.
- The web falls back from `detail.coverFileId` to `detail.venue?.coverFileId`, and the "participantsSoon" copy shows only when the preview is empty.

## Test coverage

Covered: the service-level mask for list members (`masks hidden catalog members in participantsPreview`), `coverFileId` pass-through, empty `participantsPreview` on `getNextEventSummary`, and the two web URL helpers (simple pure functions).

Not covered:

- `EventStore.listRegistrationPreview` has no test (status filter registered/attended only, cap 5, ordering, empty input, multi-event bucketing). This is the highest-risk new logic.
- No test for `getMember` detail with a preview, for the admin and organizer lists, or for non-empty `participantsPreview` on `getNextEventSummary` (Home).
- No test for a profile missing from the lookups (erased), or for the 6th registrant being cut.
- No component or UI test for `HomeScreen` or `EventsScreen` wiring; `verify.md` records this as manual only. `verify.md` also notes the demo seed has `coverFileId = null`, so the non-null cover rendering path was never exercised in a real run.
- The `fileUrl` "API base" test does not actually test the base.
