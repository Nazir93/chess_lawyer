# Review, feat/admin-birzha-shell (feature 81 / spec 0080 only), 2026-12-18

**Reviewed by**: Claude Sonnet 5.5 (author on Composer/Auto)
**Scope**: 14 files (commit `ae8eb34` = 11 files; uncommitted = `docs/scope/pilot.md`, `docs/specs/0080-event-announcement-media/verify.md`, `scripts/verify-event-announcement-media.mjs`), commit + uncommitted. Not the whole branch.
**Verdict**: Changes requested → **Addressed** (follow-up commit after review)

## Follow-up (same session)

Majors and key minors fixed before close:

- `verify.md` wording: API + schema PASS; browser surface observation; optional picker path unticked
- verify script: local-only guard, FK `SET NULL` check, non-archived venue, require member for AC-5, cleanup
- unit tests for event update / announcement patch (bad id + null clear)
- `AnnouncementMemberDetailSchema` in contracts; web `getAnnouncement` uses it

## Summary

Commit `ae8eb34` closes the 0080 build plan: `assertVenueFile` now throws 422 `file_invalid_cover` (AC-6), `ContentService.getMember` returns `imageFileId` (AC-5), the web API type is updated, and unit and contract tests are added. The production change is small and correct. I re-ran the cited suites: server 53/53 and contracts 6/6 pass. The main problem is the uncommitted verification layer. `verify.md` and `pilot.md` mark the admin UI surfaces as verified (PASS), but the script only exercises the API, and some of its checks are weaker than the checkboxes claim. The patch-path tests also leave gaps against AC-2, AC-3 and AC-6.

## Major

### 🟠 verify.md claims UI verification and FK behavior the script never checks, `docs/specs/0080-event-announcement-media/verify.md:7-15`

**Problem**: The "UI / manual" items for A06, A10 and the Mini App path are ticked `[x]` and the header says "PASS (… admin UI surfaces)". The only evidence is `scripts/verify-event-announcement-media.mjs`, which uses `fetch` against the API and never opens the admin or web app. `ADMIN_ORIGIN` is only an `Origin` header. Nothing checks that "Обложка мероприятия" / "Картинка объявления" render, or that preview and clear work in the form. Other gaps:

- The AC-1 line says "FK SET NULL", but the script only queries `is_nullable` (`scripts/verify-event-announcement-media.mjs:101-113`). It never checks `information_schema.referential_constraints.delete_rule`.
- The AC-5 member check is silently skipped when no active member exists (`:222-250`) and the script still prints `VERIFY PASS 0080`.
- AC-4 is only checked on the admin create/patch response, not on member or admin list/detail (`GET /v1/events`, `/v1/admin/events`), although verify.md says "list coalesce".

**Why it matters**: `/check verify` is the gate before review, and `pilot.md` now marks "Verify it" done on that basis. An unchecked UI surface or a skipped member path can ship under a PASS, which defeats the gate.
**Suggested fix**: Either run the admin form in a browser and tick those items from real observation, or leave them unticked and word the verdict as "API + schema + unit PASS, UI not exercised". Check `delete_rule = 'SET NULL'`. Make the script fail (or print `PARTIAL`) when the member step is skipped. Add one list or detail read for AC-4.

## Minor

### 🟡 Patch/update paths for the new fields have no unit tests, `apps/server/src/modules/events/application/events.service.test.ts:164`, `apps/server/src/modules/content/application/content.service.test.ts:128`

**Problem**: The new tests cover only `create` (event) and `createDraft` (announcement), plus the `getMember` shape. These changed branches have no test:

- `EventsService.update` (`events.service.ts:250-256`): bad `coverFileId` → 422 with no write, and `null` clears without calling `assertVenueFile`.
- `ContentService.patch` (`content.service.ts:75-81`): bad or valid `imageFileId`, `null` clear, and `imageFileId` alone satisfying the empty-patch guard.
- The unit tests mock `assertVenueFile`, so the 422 status and `code` surviving the HTTP layer is only seen in the manual script.

verify.md says "AC-6 covered by assertVenueFile 422 + create reject tests", which is accurate but leaves patch uncovered. Patch is the path AC-2 and AC-3 describe as "null clears".
**Why it matters**: The clear-with-null branch is the one most likely to regress (a falsy check turned into `!== undefined`). It is branching logic with no durable guard, because the script is not in CI.
**Suggested fix**: Add three service-level tests: event update with a bad cover (no `updateEvent` call), event update with `null` (no assert, `coverFileId: null` patched), and announcement patch with bad and `null` image. Optionally add one e2e or controller-level test that the error body is `{ code: "file_invalid_cover" }` at status 422.

### 🟡 `assertVenueFile` status change also affects venues (400 → 422), undocumented and untested, `apps/server/src/modules/files/application/files.service.ts:147-155`

**Problem**: `VenuesService.create` and `update` (`venues.service.ts:25`, `:78`) share this method, so venue cover errors now return 422 instead of 400. Spec 0080 AC-6 is about events and announcements. 0013 and the admin venue UI are not updated, and no venue test pins the new status. I found no client that branches on a 400 here (`VenuesPage` and the events page show a generic error), so this is low risk.
**Why it matters**: It is a quiet contract change to another module's endpoint. OpenAPI and the 0013 spec do not mention it.
**Suggested fix**: Note it in the 0080 Consequences or the 0013 spec, and add a venue test, or one line in the changelog.

### 🟡 Member announcement detail has no contract schema; web type is inline, `apps/web/src/features/home/announcements-api.ts:28-35`

**Problem**: `AGENTS.md` says API types come only from `packages/contracts`. `AnnouncementListItemSchema` carries `imageFileId`, but there is no `AnnouncementMemberDetail` schema. The web type is hand-written and gained `imageFileId` by hand. The server returns an untyped object, so drift between the two is not caught by Zod, OpenAPI, or `tsc`.
**Why it matters**: AC-5 says list/detail include `imageFileId`. Today the only thing guaranteeing the detail shape is a hand-copied type, and it was already wrong before this change.
**Suggested fix**: Add a contracts schema for member detail and use it in both `getAnnouncement` and the controller. A follow-up is acceptable.

### 🟡 `verify-event-announcement-media.mjs` is unsafe to point at a shared DB and leaves data behind, `scripts/verify-event-announcement-media.mjs:15-20, 112-125, 194-215`

**Problem**: The script has no guard like the `APP_ENV` check on the demo seed. `DATABASE_URL` and `VERIFY_API` come from the environment, and it creates events, files and a published announcement (`notify:false`) and never cleans them up. It also takes `venues.body.items?.[0]`, which may be an archived venue and then fail `create` with `venue_archived`. That failure would be misreported as an AC failure.
**Why it matters**: A mistaken `DATABASE_URL` or API target on staging would pollute real data. Repeated runs accumulate junk.
**Suggested fix**: Refuse to run unless the API and DB host are local, or `APP_ENV` is local or staging. Pick the first non-archived venue. Delete or unpublish the created rows at the end (or tag them for cleanup).

### 🟡 Admin edit form can silently drop an own-cover that equals the venue cover, `apps/admin/src/features/events/EventsPage.tsx:210-213` (context, not in this commit)

**Problem**: The form infers "own cover" as `coverFileId && coverFileId !== venue.coverFileId`. If the admin attached the same file id as the venue cover, the edit form shows no override and then PATCHes `coverFileId: null`. The event then silently follows the venue cover. This only matters when someone later changes the venue photo. The root cause is that the API returns only the coalesced value, not the raw override.
**Why it matters**: A small spec-vs-implementation gap with AC-2/AC-4 semantics ("null clears"). It is low probability, since it needs a re-use of the same file id.
**Suggested fix**: Optional. Expose `ownCoverFileId` (or a flag) on the admin event DTO, or document the limitation.

## Nits

- ⚪ `apps/server/src/modules/files/application/files.service.assert-venue.test.ts:25-53`: one `it` bundles three negative cases, and the "missing" case does not assert `code`. Split it, or use `rejects.toMatchObject` for all three.
- ⚪ `apps/server/drizzle/meta/`: only snapshots `0000`–`0003` exist while migrations `0004`–`0007` are hand-written. The next `db:generate` may re-emit the 0080 columns. Outside this commit's diff, but worth confirming.
- ⚪ `apps/web/src/features/home/AnnouncementsScreen.tsx`: the detail state type has no `imageFileId`, and the image is not rendered. This is acceptable because the spec lists "Member announcement feed image" under Follow-up. AC-5 conditions it on "if member feed exposes media", and the API does. Say explicitly in verify.md that the member UI intentionally does not show it.
- ⚪ Soft-deleting a file does not clear `events.cover_file_id` or `announcements.image_file_id` (the FK `SET NULL` only fires on hard delete). Previews would 404 afterwards. This was not introduced by 0080, but the spec's "soft deleted" wording is only enforced at attach time.

## Strengths

- `assertVenueFile` is the single validation point reused by events, content and venues, so AC-6 has one implementation. The change is a minimal swap to `UnprocessableEntityException` with the same stable `code`.
- Validation runs before the write in create/patch for both modules, and the event test asserts `insertEvent` is not called on rejection.
- `getMember` and list use `?? null`, so the contract shape stays stable for rows predating the migration. Web type, list item and detail are consistent.
- Contract tests cover `null`, absent, and invalid-UUID cases for both new fields. I re-ran every cited suite (server 53/53, contracts 6/6).
- The migration is additive, nullable, and `ON DELETE SET NULL`, with no enum change. This matches AC-1 and the migration plan.

## Test coverage

- **Covered**: `assertVenueFile` accept, missing, soft-deleted and wrong-kind, with 422 and `code`. Event create rejects a bad cover. Announcement `createDraft` calls the assert and persists the id. Rejection of a bad id on announcement create. `getMember` and the list item expose `imageFileId`. The contract schemas for both bodies. The coalesce domain unit (`event-cover.test.ts`).
- **Not covered**: event update and announcement patch (bad id, `null` clear, patch containing only `imageFileId`). HTTP-level 422 mapping. The venues status change. AC-4 on list/detail reads (only create/patch responses in the manual script). Admin UI upload, preview and clear (no test, and no real verification, see Major).
