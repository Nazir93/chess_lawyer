# Review, feat/a06-event-form-74, 2026-12-14

**Reviewed by**: Claude Opus 5.5 (author on a different model)
**Scope**: 33 files (5 commits), branch vs `main` (merge base `4b19adb`)
**Verdict**: Changes requested

## Summary

The branch delivers features 74–79: the A06 form (venue preview, privacy ack enforced by the server through `z.literal(true)`, locked unrated card), the A08 results desk (round tabs, `StandingsRow` standings, status banner, CSV file input), S10 registration states, S17 manual-first scanner, a bot `/start` evening card plus the `event.cancelled` template, and the onboarding shell pass. Typecheck, lint, depcruise and the focused Vitest suites are green, and the A06 slice in particular is clean. The headline problems: the bot photo card cannot work as built, and turning it on in config would mean exposing private files. A new "Подать заявку снова" CTA contradicts decided rule Q02. CSV import drops the row level issues spec 0074 asked for and shows raw English. The cancel template wiring is untested and advertises placeholders it never fills.

## Major

### 🟠 Bot `/start` photo card cannot work, and the config route invites exposing private files, `apps/server/src/modules/notifications/application/telegram-webhook.service.ts:120-134`

**Problem**: `photoUrl` is built as `${PUBLIC_FILE_BASE_URL}/${coverFileId}`. No route or object key has that shape. Files are stored as `venue/<id>.webp` (`files/domain/image-rules.ts:18`), and the only HTTP reads are `GET /v1/files/:id/url` and `/:id/content`, both behind `@Can(MatrixPolicy, "venuesRead")`, which Telegram's fetcher cannot pass. If an operator sets the variable, every `sendPhoto` fails. `TelegramBotClient.call` returns `{ ok: false }` without throwing, the result is ignored, and there is no fallback to `sendMessage`. The member silently gets no evening card at all, which is worse than leaving the variable unset.
**Why it matters**: AC-1 of spec 0077 (photo when a cover exists) cannot be met in any environment, and enabling it breaks the text fallback. The obvious ops workaround, a public `/<fileId>` route or a public bucket, would also expose avatars, because they share the `files` table and storage. File ids are UUIDv7, so they are partly guessable. That would breach the 152-ФЗ minimisation rules and the "no private data off the closed surface" rule.
**Suggested fix**: Do not depend on a public URL. Read the cover bytes on the server through the `files` module's public API, which `readContent` already offers (add the dependency to the 0001 map if it is missing), and upload them to Telegram as multipart `InputFile`. Optionally cache the returned Telegram `file_id` per cover. Whatever the transport, check `result.ok` and fall back to the text card when the photo fails. Drop `PUBLIC_FILE_BASE_URL`, or document it as a venue-only CDN that maps to `venue/<id>.webp`. Add a test for the photo path and for photo failure falling back to text.

### 🟠 "Подать заявку снова" contradicts Q02 and leads into an error, `apps/web/src/features/application/ApplicationFlow.tsx:330-334`

**Problem**: For `rejected` and `withdrawn` the status screen now shows a primary CTA that calls `createApplication()` right away. Q02 is decided, and TZ line 79 restates it: re-application only after 90 days and only with a new invite. The server enforces this. Within the cooldown the principal is not `visitor`, so the server returns `application_forbidden`. After the cooldown, unless a fresh invite has been redeemed, it returns `application_invite_required`. Either way the candidate lands on the error phase.
**Why it matters**: A rejected candidate, at a sensitive moment, is offered an action the domain forbids and then sees an error. Spec 0078 AC-4 says "no new product features", and AC-3 says "no dead ends", which this CTA creates. Business rules must not be implied in React either.
**Suggested fix**: Remove the CTA for `rejected`. If a path is wanted, show the cooldown or new-invite explanation and route to invite redeem, but only when the server says application create is allowed (for example via a flag on `/v1/me`). Decide `withdrawn` explicitly against Q02 and the TZ 3.3 transitions rather than reusing the same button.

### 🟠 CSV import drops row issues, shows raw English, and the i18n fallback never runs, `apps/admin/src/features/results/ResultsPage.tsx:215`

**Problem**: `setError(res.message || t("admin.resultsCsvError"))`. `jsonFetch` always fills `message` with the body message, `res.statusText` or `"network"`, so the localized fallback never runs. Admins see "CSV parse failed", "Validation failed", "Unknown white LCC-0042", "Bad Request" or "network". The server's `issues[]` array, with per-row `{ code, message, index }` from `tournaments.service.ts:502-506` and `:469-473`, is discarded by `jsonFetch`.
**Why it matters**: Spec 0074 AC-5 ("CSV import shows server issue messages per row") is not met, and AC-6 ("i18n only") is violated. An organizer fixing a 40-row CSV at the venue gets no row number.
**Suggested fix**: Pass `issues` through the admin `jsonFetch` failure shape. Map known codes (`tournament_csv_invalid`, `tournament_csv_unknown_white|black`, `csv_empty`, validation codes) to `packages/i18n` keys with `{{row}}`, and render a per-row list. Keep `t("admin.resultsCsvError")` as the fallback for unknown codes and network errors. Ideally `onSaveGames` and `onValidate` use the same mapper, since `onValidate` has the same raw-English pattern already.

### 🟠 Cancel template wiring is untested, advertises unfilled placeholders, and leaks a raw ISO date, `apps/server/src/modules/notifications/application/event-outbox.consumer.ts:201-211`

**Problem**: (a) Spec 0077 AC-5 asks for a unit test on the cancel template key. There is none: no consumer test renders `event.cancelled` or covers the fallback `catch`. (b) The `event.cancelled` outbox payload (`events/infra/event.store.ts:264-268`) carries only `eventId`, so `reason` is always `""`. Yet the registry offers `reason`, `venue`, `address`, `format` and `timeControl` to template editors, and admins must enter a cancel reason. An edited body such as `Причина: {{reason}}` will ship as `Причина: .`. (c) `startAt` is passed as a raw ISO string (`2026-12-20T15:00:00.000Z`) to a user-facing template. (d) The `catch {}` swallows errors with no log, so a broken DB template silently reverts to hard-coded copy.
**Why it matters**: This is new branching and error handling on the notification path with no test, and a template editor whose advertised placeholders render empty is a correctness bug admins will hit as soon as they customise the copy.
**Suggested fix**: Add the cancel `reason` (and venue or address if wanted) to the outbox payload in the events store, then pass them through. Otherwise narrow `allowedPlaceholders` to what the consumer actually fills. Format `startAt` in Europe/Moscow as the `/start` card does. Log a warning in the catch, and run the rendered text through `truncateBotText` as `processAnnounce` does. Add consumer tests for the render path and the fallback path.

## Minor

### 🟡 Expired-offer error flashes and is announced on every mount, `apps/web/src/features/events/EventsScreen.tsx:881,943-951`

`remainingMs` starts at `0`, and the first tick only runs in `useEffect` after paint. Each time an offered registration renders, the first paint shows `events.offerExpired` in a `role="status"` node. Screen readers announce "Предложение места истекло" before the timer appears. Initialise state lazily from `offerExpiresAt`, or derive it during render. Separately, the expired copy says "Запишитесь снова, если есть места", but the branch returns without a register CTA or refresh, which is a dead end until the user leaves the screen. Trigger `refresh()` on expiry or render the register path.

### 🟡 `offer_expired` is mapped on the wrong call, `apps/web/src/features/events/EventsScreen.tsx:1016` and `:961-964`

The server returns `offer_expired` only from `canAcceptOffer` (`events/domain/registration.ts:47`), not from register. The new mapping on `registerEvent` is dead code, and `acceptOffer` still shows the generic `events.offerError`, including on client and server clock skew. Spec 0075 AC-3 asks for offer expiry errors mapped to Russian. Move the mapping to the accept handler, and add `event_full` there too.

### 🟡 Round filter hides the row while you edit its round, `apps/admin/src/features/results/ResultsPage.tsx:278-283,498`

With a round tab active, the visible rows are filtered by `row.roundNo` live. Deleting the "2" to type "3" makes the row vanish mid-edit. Either make the round field read-only under a specific tab, or filter on a snapshot taken when the tab is chosen.

### 🟡 Fallback venue option shows a raw UUID, `apps/admin/src/features/events/EventsPage.tsx:399-403`

Spec 0073 AC-1 says the disabled option for an archived or missing venue should be labelled with the address or name from the event detail when available. It renders `{venueId}`. `fillFromEvent` already has `d.venue`, so keep its name or address in state and use it.

### 🟡 Bot card copy is hard-coded in the application service, `apps/server/src/modules/notifications/application/telegram-webhook.service.ts:102-138`

"Ближайший вечер", "Открыть вечер", "(МСК)" and the caption layout live inline, while existing bot copy sits in `domain/bot-copy.ts`, where it is pure and testable and ready for the EN stage. The caption is also not capped at Telegram's 1024-character limit. Move the copy and formatting into a domain helper with a test, and truncate.

### 🟡 Waitlisted state shows two nearly identical lines, `apps/web/src/features/events/EventsScreen.tsx:928-937`

`events.waitlistConfirmed` ("Вы в листе ожидания (место 3).") and `events.waitlisted` ("Вы в листе ожидания, место 3") render one after the other. Keep one, or make the second line add information such as how offers work.

### 🟡 Admin `onSubmit` reuses the checkbox label as the error message, `apps/admin/src/features/events/EventsPage.tsx:251-253`

The guard is unreachable in normal use, since both the button and `required` block it. If reached, the error reads "Подтверждаю, что ознакомился…", which is a label, not an error. Add a short error key such as `admin.eventsPrivacyAckRequired`.

### 🟡 New pure logic has no tests, multiple files

The project already has the pure-helper test pattern in `apps/admin/src/features/*/…test.ts`. Still untested: `httpsMapUrl` and `sitePrivacyHref` (the protocol filter is a security-relevant guard against `javascript:` map URLs), `standingName`, the round-option and visible-row derivation in `ResultsPage`, and the S10 state matrix in `RegistrationActions`. Spec 0073 AC-5 explicitly asked for a helper test of "ack required on create payload". Extract the helpers beside their components and cover them.

## Nits

- ⚪ `packages/i18n/src/index.ts:650`: `admin.eventsConsentNote` is no longer rendered but `parity-keys.test.ts:76` still asserts it. Drop both, or keep the key on purpose.
- ⚪ `apps/admin/src/features/events/EventsPage.tsx:552-555`: the inline `style={{ gap, alignItems }}` belongs in `.events-privacy-ack` in `styles.css`.
- ⚪ `packages/i18n/src/index.ts:727-728`: `resultsStatusBannerHint` mixes English verbs ("validate → submit → publish") into Russian copy. Use the button labels.
- ⚪ `apps/admin/src/features/results/ResultsPage.tsx:114-116`: `roundOptions` accepts any numeric string ("1.5", "01") as a tab. Filter to positive integers and normalise.

## Strengths

- The A06 privacy gate follows its spec: `z.literal(true)` on create only, the controller strips the ack before `EventsService.create` so the service and demo seed stay ack-free, a contracts test covers missing, false and true ack plus a patch body without ack, and a duplicate prefill resets the ack. The type-flip reset of tournament state and the protocol whitelist in `httpsMapUrl` (only `https:`, which blocks `javascript:` and `http:`) are careful touches.
- `Switch` now enforces `disabled` both on the element and in the click handler, with `aria-disabled`. The `/start` enrichment is wrapped so a calendar failure never breaks `/start`, it reuses the existing `listUpcomingSummaries` public API (depcruise green, no new module edge), and the cancel render runs once per row, outside the recipient loop.
- Gates verified locally: `pnpm typecheck`, `pnpm lint` and `pnpm depcruise` all pass. Focused suites pass: contracts create-body (3), telegram webhook (5), web styles parity (2) and i18n (22). The OpenAPI snapshot does not include `CreateEventBody`, so CI does not diff it.

## Test coverage

Covered: the create-body ack schema, the member `/start` text-card path (`sendPhoto` not called when no public base is set), the CSS parity selectors for the auth shell, and the i18n keys.

Not covered:

- the `/start` photo path and its failure fallback
- the `event.cancelled` template render and fallback (spec 0077 AC-5)
- the admin helpers `httpsMapUrl`, `sitePrivacyHref` and `standingName`, and the round filtering
- the S10 registration state matrix and the offer-expiry timer
- the "create again" application branch
- any test proving the HTTP 400 `event_invalid_body` when the ack is missing; the schema test covers it indirectly, which is acceptable under spec 0073 step 5

The S10 and S17 changes rely on `/check verify` for behavior; the specs note live waitlist verification is still pending.
