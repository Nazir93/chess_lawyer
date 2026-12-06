# Review, feat/event-announce-a06 (feature 40 / spec 0038), 2026-11-30

**Reviewed by**: claude-sonnet (author on Composer)
**Scope**: 12 changed files + 1 untracked spec dir (`docs/specs/0038-s09-post-event/`), uncommitted
**Verdict**: Approved (majors addressed post-review)

## Follow-up (same session)

- Added tests: member no-show → self only; published → `noShows: []` + `completionSummary: null`.
- Self-name fallback uses `membershipNumber` before registration-id slice.
- Spec Assumed: aggregate `noShowCount` visible to all members.
- `vitest` events.service: 17 passed.

## Summary

The change enriches `GET /v1/events/:id` with `organizers`, `noShows` and `completionSummary`, and rewires the S09 web screen to show them. Q28 filtering is done server-side through the existing `checkin.verify` matrix, which is the right seam. The logic is mostly correct and `vitest` (events module) and `pnpm typecheck` are green.

## Major

### 🟠 ~~Spec critical scenario "Member is no-show → self only" has no test~~ — fixed

Was: missing coverage for the Q28 self-only branch and non-completed empty/`null`. Now covered by dedicated tests; self displayName falls back to membership number.

## Minor

### 🟡 `noShowCount` is exposed to every member, `events.service.ts:~768-775`, `packages/contracts/src/index.ts` (`EventCompletionSummarySchema`)

**Problem**: `completionSummary.noShowCount` is returned to all members. Q28 says a member sees "only their own no-show" and TZ section 9 limits no-show lists to Q28 scope. The count is arguably derived data. A small club (for example 10 people, 1 no-show) lets a member infer that someone did not come. The spec implies this is intended ("краткие числа пришли / неявки") but does not state it as a decision.
**Why it matters**: Low-risk, but it is a product/privacy decision that is not recorded as `Assumed` in the spec, and the test "hides other no-shows from regular members" asserts `noShowCount` is 1 for a regular member, which locks the behaviour in.
**Suggested fix**: Either record "aggregate no-show count visible to all members" as an `Assumed` item in spec 0038 or ask the owner, or return `noShowCount` only when the viewer can see the list (or is the no-show themself).

### 🟡 Full participant list loaded just to count, on every completed-event detail view, `events.service.ts:~768`

**Problem**: `getMember` calls `store.listParticipants(id)` (a join across `registrations` and `memberships`, no limit) for every detail request on a completed event, to compute two counters and, for the organizer, the names. It also runs three or four sequential awaits (organizers, names, participants, names) after the existing ones.
**Why it matters**: Not a hot problem at club scale (NFR02/13 headroom), but it is a read path used by all members, and the spec's "Negative" section only acknowledges the extra queries. A `COUNT(*) FILTER (WHERE status = ...)` query would be cheaper, and the list needs to be loaded only for viewers who pass `checkin.verify`.
**Suggested fix**: Add a store method returning `{ attendedCount, noShowCount }` and call the full list only when `canSeeAllNoShows`. Optionally run the organizer lookup in `Promise.all` with the previews.

### 🟡 Self no-show display name falls back to part of the registration id, `events.service.ts:~796-800`

**Problem**: `selfName?.trim() || myRegistration.id.slice(0, 8)` shows 8 characters of a UUID v7 registration id to the user as a "name". It is meaningless to the member, and it exposes an internal identifier (it is a time-ordered UUID prefix) in a user-facing field. The organizer branch falls back to `membershipNumber`, which is at least meaningful.
**Why it matters**: Inconsistent fallback and a confusing UI string. A profile row should always exist for an active member, so this path is rare, but it is still wrong.
**Suggested fix**: Use the member's `membershipNumber` (already available from `membership.findActiveByUserId`, the `number` field) so both branches fall back consistently.

### 🟡 Organizer names are not passed through the Q27 catalog mask, `events.service.ts:~754-761`

**Problem**: `organizers` uses `profiles.getDisplayNames` directly, without the `HIDDEN_PREVIEW_LABEL` / `showInCatalog` logic that `buildPreviews` applies to participants (Q27: members hidden from the catalog appear as "Участник клуба"). The spec records this as `Assumed` ("public role on the event"), so it is not a spec violation, but it is a PII visibility choice that overrides the owner's own visibility settings (AGENTS: "Видимость полей профиля определяет владелец").
**Why it matters**: An organizer who set the display name to hidden in catalog is still shown by name to all members and, since the endpoint is member-only, to the whole club only. Low impact, but it is a consent question and the assumption should be confirmed.
**Suggested fix**: Confirm with the owner and move the assumption to `open-questions.md`, or apply the same mask rule. Also exclude organizers whose membership is no longer active, if that is wanted.

### 🟡 Hardcoded Russian fallback `"Организатор"` in the server, `events.service.ts:759`

**Problem**: AGENTS says all strings live in `packages/i18n`. A literal is built into the API response instead. There is precedent (`HIDDEN_PREVIEW_LABEL = "Участник клуба"` at line 40), so this follows the existing pattern, but it widens the debt.
**Why it matters**: Future English support, and the web would show "Организатор" as the host name even if the profile has no name.
**Suggested fix**: Return `displayName: null`/omit and let the client apply `t("events.organizerFallback")`, or track it together with `HIDDEN_PREVIEW_LABEL` as one i18n debt item.

## Nits

- ⚪ `apps/server/src/modules/events/application/events.service.ts:~1061-1071`, the inline `extras` type duplicates `EventOrganizerPublic` / `EventNoShow` / `EventCompletionSummary` from `@lcc/contracts`; import the types.
- ⚪ `apps/web/src/features/events/EventsScreen.tsx:~179-186`, list `key` is `displayName-index`; fine for a static list, but two same-named no-shows rely on the index.
- ⚪ `apps/web/src/features/events/EventsScreen.tsx:~147-154`, the summary line has no pluralisation or "participants/games" part. TZ S09 asks for "участников, партий"; spec defers games, so note it in the follow-ups (it is already there).
- ⚪ `apps/server/src/modules/events/application/events.service.test.ts:~63`, `store.listParticipants = vi.fn()...` reassigns a mock that already exists in the object (`listParticipants: vi.fn()`); a `mockResolvedValue([])` is enough. `matrix.allow` is set to `true` in one test and relies on the next test resetting it, because `clearAllMocks` keeps implementations; set it in `beforeEach`.
- ⚪ `apps/web/src/features/home/HomeScreen.tsx:~270`, `placeLine` still falls back to `next.regulation` while `dateLine` now also carries regulation; the regulation can be shown twice when the venue name is missing.

## Strengths

- Q28 is enforced on the server through the existing `MatrixPolicy` (`checkin.verify`, scoped by `eventId`), not in the UI, and the controller now passes the `AuthUser`, so there is no second permission model.
- A regular member never receives other people's no-show names. The test asserts that.
- The contract is additive (Zod schemas, defaults in `toDetail`), so other callers of `toDetail` (admin) are unaffected, and typecheck is green across the monorepo.
- The `hostName` bug (regulation shown as the host) is fixed in all three call sites, and regulation moves to the date line as the spec requires.
- Spec 0038, `AGENTS.md`, CHANGELOG and scope are updated together.

## Test coverage

`vitest` is configured. The events module run passes (38 tests, 15 in `events.service.test.ts`), and `pnpm typecheck` passes for all 11 tasks. Covered: organizer/admin sees the full no-show list, summary counts, organizer names, the regular member does not see others' no-shows. Not covered: member who is a no-show seeing only themself (spec scenario, privacy-relevant branch), non-completed event returning empty/`null`, the fallback names, anonymous viewer, and web rendering of the new sections (`EventsScreen` has no test for the summary or the no-show list; hiding the section when `noShows` is empty). I did not run `pnpm depcruise` or the web tests.
