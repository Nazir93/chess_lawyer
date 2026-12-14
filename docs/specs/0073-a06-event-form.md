# 0073. A06 event create form parity (refs 23–26)

**Date**: 2026-12-14
**Status**: In Progress

## Summary

Admin A06 already creates and edits evenings with most fields. This slice closes the remaining reference gaps: venue preview (address, map link, cover) inside the form, a real privacy checkbox with a link to the public policy, clearer section order matching refs 23–26, and honest rating UI for non tournament types. Free play stays a flag on the event. Arena, 960, fees, and city feed privacy stay out.

## Context

Reference findings (party 4, refs 23–26) ask for a create form that feels like a full evening constructor without the zoo of formats. Feature 12 and later admin polish already ship type, venue select, title (server default from venue and date), start and cutoff, capacity, description, freePlayAfter, and tournament controls. What still feels incomplete is composition and two missing controls: an in form venue surface (name, address, map, cover from the venues catalog, no inline «new venue») and an attestable privacy acknowledgment instead of a static note.

Leaving this open keeps A06 «almost» while Global and pilot ops treat the form as done. The work is an ENHANCEMENT of `apps/admin` EventsPage plus a thin contracts and create body check. No new event table columns. Approach: Tracer Bullet (UI → contracts → create validation → i18n) on the existing NestJS and React admin stack.

## Requirements

**User stories**:

- As an admin or organizer with `eventsManage`, I want the A06 create and edit form to show venue cover, address, and map when I pick a venue, so I confirm the right place before save.
- As an admin or organizer creating an evening, I want a privacy policy checkbox with a link, so create is blocked until I acknowledge the club privacy policy.
- As an admin creating a non tournament evening, I want the rating control to show that the evening is unrated and locked, so I do not hunt for a missing toggle.
- As the club product owner, I want auto title from venue and date to stay server side with a clear hint and optional override, and free play to stay a boolean flag, so we do not invent a second activity type.

**Acceptance criteria**:

- **AC-1**: When a venue is selected in create or edit, the form shows that venue’s `name`, `address`, map control if `mapUrl` is a non empty `https:` URL (open in a new tab with `rel="noopener noreferrer"`, link text from i18n), and cover via existing `EventCoverThumb` / `useFilePreview` → `GET /v1/files/:id/content` (pending placeholder while loading; omit img when `coverFileId` is null). Changing venue updates the preview. Empty select state: muted «выберите площадку» only. If edit’s `venueId` is missing from the active list, keep the id in a disabled option labeled with address from event detail when available. No inline create venue control.
- **AC-2**: On create (not edit), a required checkbox (always starts unchecked, including after duplicate prefill and after failed submit reset of the ack only) plus a link to `{VITE_SITE_ORIGIN|/privacy/}` sits above the submit row. `VITE_SITE_ORIGIN` is optional in admin `vite-env`; fallback `https://lawyerchess.com` (canon public site host). Link opens in a new tab with `noopener noreferrer`. Submit stays disabled until checked. HTTP create body must include `privacyPolicyAck: true`; `CreateEventBodySchema` uses `z.literal(true)`; controller keeps today’s `BadRequestException` `{ code: "event_invalid_body" }` (HTTP 400) on parse failure. After parse, strip `privacyPolicyAck` before `EventsService.create` (service input and demo seed stay ack free). Edit and patch do not require the ack. Create audit payload may include `privacyPolicyAck: true` when the existing create audit already stores a meta object; if create audit has no meta today, skip rather than invent a new audit action.
- **AC-3**: Target section order (create and edit): type → venue (+ preview) → title (with existing default hint) → startAt → cutoffAt (secondary under start, existing hint) → capacity → description → free play toggle → for tournament: rating switch + system + time control + rounds; for non tournament: locked unrated card (**AC-4**) → privacy ack (create only) → submit. No fee field, no arena/960/team format picker.
- **AC-4**: For `type !== "tournament"`, show a disabled Switch card (same `admin-toggle-card` pattern), `checked={false}`, aria disabled, copy via new i18n key that only tournaments can be rated. When type changes away from tournament, clear tournament local state from the create payload (omit `tournament`). When type becomes tournament, keep today’s defaults (`rated`, swiss, etc.). No new event level rating column.
- **AC-5**: Empty title still lets the server set default title via `defaultEventTitle(venue, startAt)` in `apps/server/src/modules/events/domain/title.ts`. Client hint remains. `freePlayAfter` stays boolean on create and patch. All new strings live in `packages/i18n`. Update OpenAPI snapshot via `pnpm contracts:openapi` if CI diffs it. typecheck, lint, and tests green: contracts schema test next to existing create body tests; admin form gate test under `apps/admin` Vitest/RTL if the app already has a test runner pattern, else a pure helper test for «ack required on create payload» extracted beside the form.

## Options considered

### Option 1: UI only polish

Preview and checkbox only in admin. No contracts change. Consent is not attestable on the API.

**Pros**:

- Fastest ship
- No API churn

**Cons**:

- Privacy ack can be bypassed by any client calling create
- Weaker against 152 FZ style expectations for organizer flows

### Option 2: Fix in place with thin create ack (chosen)

Keep schema and modules. Add venue preview and section order in admin. Add `privacyPolicyAck` literal on create body only. Rating locked card for non tournament. No migration.

**Pros**:

- Matches findings without new tables
- Server enforces ack
- Small blast radius

**Cons**:

- Ack is not stored as its own audit field (create audit still records the action)
- Non tournament rating is display only

### Option 3: Persist consent and event level rated flag

New columns `organizerConsentAt`, `countsForRating` on events; migrate; wire rating for club night.

**Pros**:

- Stronger audit trail
- Literal «evening rated» model

**Cons**:

- Overkill: rating protocol already keys off tournament results
- Migration and rating domain risk for a form polish slice

## Decision

**Chosen option**: Option 2: Fix in place with thin create ack.

Enhance A06 composition and gate create with `privacyPolicyAck: true` in contracts and `EventsService.create`. Venue data comes from the already loaded venues list. Free play stays `freePlayAfter`. Rating policy stays tournament only.

**Implementation skills**: `develop` (`.agents/skills/develop/`) · `nestjs-feature` (`.agents/skills/nestjs-feature/`) · `tdd` (`.agents/skills/tdd/`)

## Rationale

Most fields already exist end to end. The honest gap is presentation plus one enforceable privacy gate. Option 1 fails the attestable checkbox ask. Option 3 invents rating semantics the domain does not need. Option 2 closes refs 23–26 without touching venues CRUD, announce (0037), or desk (0072).

## Feature design

**Data model sketch**:

No new tables or columns. Reuse:

- `events` row fields already written by create and patch
- Venues from `GET /v1/admin/venues` → `VenueListResponse` / `VenueDetailSchema` fields `id`, `name`, `address`, `mapUrl` (nullable string), `coverFileId` (nullable uuid). Form today loads via `listVenuesForEvents()`; keep that. Prefer active (non archived) venues the list already returns for create; archived create remains blocked server side (`venue_archived`).
- Create body gains `privacyPolicyAck: z.literal(true)` required on HTTP POST create only; stripped before `EventsService.create`

**State transitions**: none new (draft publish cancel unchanged).

**API surface**:

| Endpoint                | Method | Key inputs                                        | Key outputs              | Auth                                      | Key errors                                                                             |
| ----------------------- | ------ | ------------------------------------------------- | ------------------------ | ----------------------------------------- | -------------------------------------------------------------------------------------- |
| `/v1/admin/events`      | POST   | existing create fields + `privacyPolicyAck: true` | event detail             | admin session + `eventsManage`            | 400 `event_invalid_body` without ack or other Zod fail; existing 403; `venue_archived` |
| `/v1/admin/events/:id`  | PATCH  | unchanged (no ack)                                | event detail             | same                                      | unchanged                                                                              |
| `/v1/admin/venues`      | GET    | (existing)                                        | `VenueListResponse`      | same manage surface                       | unchanged                                                                              |
| `/v1/files/:id/content` | GET    | file id                                           | bytes / blob for preview | admin session (existing `useFilePreview`) | existing                                                                               |

**Callers of create**:

- Admin UI `createEvent` in `apps/admin/src/features/events/api.ts` (only HTTP client) must send ack
- HTTP controller `admin-events.controller` `POST` parses schema then strips ack into service
- Demo seed `apps/server/src/db/seed/demo/main.ts` calls `EventsService.create` directly and does **not** send ack (unchanged)
- No bot or web member create path

**Value sourcing**:

| Action                   | Value produced / displayed         | Source                                                                                                |
| ------------------------ | ---------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Venue preview            | name, address, mapUrl, coverFileId | Selected `VenueDetail` from `listVenuesForEvents` state                                               |
| Cover img src            | object URL or null                 | Existing `useFilePreview(fileId)` → authenticated `GET /v1/files/:id/content`                         |
| Map link                 | href + visible when https          | `venue.mapUrl` if starts with `https:`; else muted empty copy `admin.eventsVenueMapMissing`           |
| Privacy link href        | absolute URL                       | `(import.meta.env.VITE_SITE_ORIGIN?.replace(/\/$/, "") \|\| "https://lawyerchess.com") + "/privacy/"` |
| Default title when empty | string                             | Server `defaultEventTitle` in `domain/title.ts` (existing)                                            |
| Rating locked state      | unrated, disabled Switch           | Client when `type !== "tournament"`; no API field                                                     |
| Create privacy ack       | `privacyPolicyAck: true`           | Checkbox → create body; Zod literal at HTTP; stripped before service                                  |
| Free play                | `freePlayAfter` boolean            | Existing create and patch field                                                                       |

**Key invariants**:

- Tournament create still requires `tournament` object; non tournament must not send `tournament`
- Capacity null means unlimited (existing)
- Refs 27–30 formats stay out of the form
- Ack is organizer or admin attestation that they have read the club privacy policy before creating an evening that will hold member registrations; it is not a substitute for member consent on join. Request scoped; optional audit meta if create already supports it

**Security model**:

- Same as today: admin cookie session + `MatrixPolicy.eventsManage`
- Privacy ack is not a substitute for RBAC; it is an extra create gate
- Public privacy page stays on the site app (`noindex` rules for app and admin unchanged)
- Cross origin privacy link does not send admin cookies (`noreferrer`)

**Configuration required**:

- `VITE_SITE_ORIGIN` (optional): public site origin for privacy href; unset → `https://lawyerchess.com`. Wire into admin `vite-env.d.ts` and staging or production admin image build args the same way `VITE_API_URL` is set. No new server secret.

**Critical test scenarios**:

- Happy path: select venue → preview shows address and cover → check privacy → create club night → 201 and list row, verifies **AC-1**, **AC-2**, **AC-5**
- Create without ack: UI blocked; API 400 `event_invalid_body` if forced, verifies **AC-2**
- Tournament: rating switch writable; non tournament: locked unrated card; type flip omits tournament, verifies **AC-4**
- Edit path: no privacy checkbox required; patch without ack succeeds, verifies **AC-2**, **AC-3**
- Duplicate create: form prefills fields but privacy checkbox stays unchecked, verifies **AC-2**
- Permission denied without `eventsManage` unchanged, verifies existing auth (regression)

## Migration plan

**Strategy**: no migration needed

**Phases**:

1. Contracts + create validation + admin UI + i18n in one PR

**Rollback**: revert the PR; old clients that omit ack will fail create until rolled back or updated

**Risks**: forgetting to send ack from duplicate or prefill flows; cover with create path tests. Deploy order: ship contracts + server (HTTP gate) and admin in the same release train; admin without ack cannot create against a new server (acceptable for first party admin). Demo seed bypasses HTTP and stays green.

## Build plan

1. Extend `CreateEventBodySchema` with required `privacyPolicyAck: z.literal(true)`; keep patch and `EventsService.create` input unchanged. Contracts unit test for ack required / patch free. Satisfies **AC-2**.
2. In `admin-events.controller` create: after successful parse, omit `privacyPolicyAck` when calling `EventsService.create`. Keep 400 `event_invalid_body`. Optionally fold ack into existing create audit meta only if that helper already accepts arbitrary meta. Satisfies **AC-2**.
3. Admin form: venue preview from selected `VenueDetail`, section order per **AC-3**, locked rating card, create only privacy checkbox + `VITE_SITE_ORIGIN` link, wire ack into create payload; duplicate and reset leave ack unchecked. Satisfies **AC-1**, **AC-3**, **AC-4**, **AC-5**.
4. i18n RU keys for map missing, privacy checkbox and link, locked rating hint; `VITE_SITE_ORIGIN` on `vite-env.d.ts`; `pnpm contracts:openapi`. Satisfies **AC-5**.
5. Tests: contracts schema; controller or schema level missing ack → 400; typecheck touched packages. Satisfies **AC-1**–**AC-5**.

## Consequences

**Positive**:

- A06 matches findings party 4 without new domain entities
- Privacy create gate is enforceable

**Negative / tradeoffs**:

- Consent is request scoped, not a dedicated audit column
- Non tournament «rating toggle» is honestly disabled, not a stored flag

**Neutral**:

- Announce button and desk checkin stay as in 0037 and 0072
- Feature 75+ (results entry, S10, S17, bot media, shell parity) remain separate

## Follow-up

- [ ] If legal later wants stored organizer consent timestamps, enroll a small audit enrichment slice (not blocking 74)
- [ ] Visual parity of admin shell chrome stays under feature 79 / 58, not this form field slice

## References

**Project sources**:

- `docs/design/references/findings.md` party 4 (refs 23–26)
- `docs/scope/stage2.md` feature 74
- Specs 0014 events calendar, 0013 venues files, 0037 event announce A06, 0072 admin desk
- `apps/server/src/modules/events/domain/title.ts` default title
- Public privacy page `apps/site/src/pages/privacy.astro`
