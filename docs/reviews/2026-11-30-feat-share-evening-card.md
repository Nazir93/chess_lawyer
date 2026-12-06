# Review, feat/share-evening-card, 2026-11-30

**Reviewed by**: claude-sonnet (author on Composer)
**Scope**: 13 files (8 modified, 2 new code/test files, 3 new spec files), branch `feat/share-evening-card` vs `HEAD` (everything is still uncommitted, so the diff is working tree vs `HEAD` = `feat/s09-post-event` tip)
**Verdict**: Approved (majors addressed post-review)

## Follow-up (same session)

- PNG uses i18n `placeLabel` / `siteLabel` / `ratingSub`; share text includes event title.
- `shouldShowShareEvening` + `shareEveningResult` navigator branches tested; AbortError → cancelled.
- Points unit neutral «очк.»; fetch waterfall gated on own standing; share button disabled while in flight.

## Summary

Adds a client-only «мой вечер» card on completed S09: `ShareEveningCard` in `@lcc/ui`, a self-match by `membershipNumber`, a share helper (Web Share / clipboard / canvas PNG), i18n keys and an optional rating Δ from catalog history.

## Major

### 🟠 ~~Hard-coded Russian string in canvas renderer~~ — fixed

### 🟠 ~~Share helper branching untested~~ — fixed (`shouldShowShareEvening` + navigator stubs)

## Minor

### 🟡 Cancelling the share sheet is reported as "copied", `apps/web/src/features/events/share-evening.ts:133-145`

**Problem**: Any rejection from `nav.share` (including `AbortError` when the user dismisses the sheet, `NotAllowedError`, or "share already in progress" on double tap) falls into the `catch`, which silently writes to the clipboard and returns `"copied"`; the UI then shows «Текст скопирован».
**Why it matters**: A user who deliberately cancels gets an unrequested clipboard overwrite and a misleading notice. There is also no in-flight guard on the button, so a double tap triggers exactly this path.
**Suggested fix**: Treat `AbortError` as a silent no-op (new result such as `"cancelled"`), only fall back to clipboard for other errors, and disable the button while sharing.

### 🟡 Wrong Russian plural for points, `packages/i18n/src/index.ts:526`

**Problem**: `sharePointsOf: "очка"` is used for every value, giving «5 очка», «0 очка», «1 очка», «10 очка» on the card and in the shared text. Fractional points (2.5) are also printed with a dot (`String(own.points)`) rather than the ru comma.
**Why it matters**: The text is posted publicly under the club brand; the repo already has `pluralCategory` and a `plurals.*` mechanism, and the existing standings rows use the neutral «очк.» (`i18n/src/index.ts:630`).
**Suggested fix**: Add `plurals.points_*` with the existing helper, or reuse the neutral abbreviated form; format the points number with ru-RU locale.

### 🟡 Share text does not contain the event title, `apps/web/src/features/events/EventsScreen.tsx:390-401`, `packages/i18n/src/index.ts:532`

**Problem**: Spec critical scenario "Share pressed → Text contains place and title" is not met: the template and card show brand, name, place, points, venue, date/regulation but never `detail.title`. The unit test asserts the template without a title, so it cannot catch this.
**Why it matters**: The shared message is hard to place without the event name; it also contradicts the spec the verify step claims to have checked.
**Suggested fix**: Add `{{title}}` to the template/payload (and card/PNG if desired) or amend the spec scenario deliberately.

### 🟡 Text template built with chained `.replace(regex, string)`, `apps/web/src/features/events/share-evening.ts:15-26`

**Problem**: Replacement strings are user data (display name, venue) passed as plain strings, so `$&`, `$'` or `` $` `` inside a name are interpreted as replacement patterns, and because replacements are sequential a name or venue containing `{{date}}` / `{{place}}` is substituted again by later steps. `t(key, params)` in `@lcc/i18n` already does a single-pass safe interpolation.
**Why it matters**: Low probability, but this is user-controlled text rendered into a message that goes out under the club brand; the helper also duplicates interpolation logic.
**Suggested fix**: Call `t("events.shareText", {...})` with the params (single pass, function replacer), and keep the helper only for the optional Δ line, or use a function replacer in one regex pass.

### 🟡 PNG text is not fitted or wrapped, `apps/web/src/features/events/share-evening.ts:55-103`

**Problem**: Canvas is a fixed 720x960 with unwrapped `fillText`. `venueLine` is `name · address` at 24px from x=48, and `displayName` at 36px; long values overflow the right edge. Fonts are `serif` / `sans-serif` rather than the brand display font, rating Δ (up to 5 chars at 48px) has no colour semantic, and the avatar is omitted. `cssToken` reads theme tokens at render time, so light/dark follows the user's theme.
**Why it matters**: The image is the artifact people publish; clipped text looks broken, and it is the only part of the slice that cannot be eyeballed from the on-screen card.
**Suggested fix**: Measure with `ctx.measureText` and wrap or ellipsise venue/name/date, use the same font stack as the theme, and check the PNG visually in the browser verify step.

### 🟡 Serial fetch waterfall and unneeded personal-data requests, `apps/web/src/features/events/EventsScreen.tsx:122-140`

**Problem**: After `getEvent` and `getEventStandings`, the effect sequentially awaits `fetchMe`, `fetchMyProfile` and `getCatalogMember` for every completed event with a tournament, before knowing whether the user has a row in standings. Non-participants and admins pay three extra requests (including a catalog detail call) for a section that will be hidden. There is also no cancellation, so quickly moving between events can let a late response from event A set `me` / `ratingDelta` for event B (the existing `standings` has the same race, but this slice adds more state to it).
**Why it matters**: Latency on S09 and wasted load; the stale-response race can show a delta from another event.
**Suggested fix**: Fetch `me` in parallel with standings, compute `findOwnStanding` first and only then load profile and catalog (in parallel); add an `ignore` flag in the effect cleanup. Consider receiving `me` from the existing auth bootstrap instead of re-fetching.

### 🟡 Cross-feature API imports and duplicated `fetchMe`, `apps/web/src/features/events/EventsScreen.tsx:27-29`

**Problem**: `features/events` now imports `fetchMe` from `features/card/api.js` (while `features/auth/api.ts` has a richer `fetchMe` with network flags), `fetchMyProfile` from `features/profile`, and `formatRatingDelta` from `features/rating`. Only `catalog` was imported previously.
**Why it matters**: Feature-to-feature coupling grows (depcruise does not forbid it, passes), and the choice of the `card` version is arbitrary.
**Suggested fix**: Use the auth module's `fetchMe` or a prop/context, and avoid the profile call by taking `avatarUrl` from the catalog detail when available.

### 🟡 `ShareEveningSection` composes the same data twice, `apps/web/src/features/events/EventsScreen.tsx:373-427`

**Problem**: Card props and share payload are built separately from the same values (`placeLabel` vs canvas label, `deltaLabel`, venue/date lines), which is exactly how the PNG drifted from the card (see Major 1). The section is also defined in the already large `EventsScreen.tsx`.
**Suggested fix**: Build one view-model once and derive card props and share payload from it; move the section to its own file in `features/events`.

## Nits

- ⚪ `packages/ui/src/components/club.tsx:192-199`, delta tone is derived by parsing the label's first character; prefer a numeric `ratingDelta` / `ratingDeltaTone` prop like `RatingRow` (`deltaTone`).
- ⚪ `packages/ui/src/components/club.tsx:163`, default `brandLabel = t("brand.name")` pulls i18n into the primitive; the other primitives take labels as props.
- ⚪ `apps/web/src/features/events/share-evening.ts:117`, filename `moy-vecher.png` is a transliteration; `lcc-evening.png` is clearer.
- ⚪ `apps/web/src/features/events/share-evening.ts:140`, empty `catch { /* ignore */ }` hides a clipboard failure; fine as a fallback, but a short why-comment would help.
- ⚪ `apps/web/AGENTS.md`, the Events S08/S09/S10 line does not yet mention the share card; leave for `/sync`.
- ⚪ `docs/specs/0039-share-evening-card/index.md`, status still "In Progress" (correct until review/document), `stage2.md` verify/test lines cite only unit tests.

## Strengths

- Narrow, correct Tracer Bullet: no new endpoints or modules, self-match by `membershipNumber` avoids inventing a server `myStanding`, and the card hides on `null`/empty cases (`findOwnStanding` handles missing numbers cleanly).
- Share flow degrades sensibly (files + text → text → clipboard) and feature-detects `canShare`, with no Telegram SDK in the feature layer.
- Primitive lives in `@lcc/ui` using existing theme tokens only (all referenced `--lcc-*` tokens exist), brand is "Lawyer Chess Club", and `typecheck` and `depcruise` pass.
- Clean spec/rationale with explicit out-of-scope items and follow-ups; CHANGELOG and scope entries are consistent.

## Test coverage

`share-evening.test.ts` (4 tests, passing) covers `findOwnStanding` (match, miss, null/undefined) and `buildShareEveningText` (fill and Δ append). Untested new logic: `shareEveningResult` (all branches and error paths, security/UX relevant clipboard fallback), `renderShareEveningPng`, the `EventsScreen` effect (completed + tournament gating, `me` failure, race on navigation), `ShareEveningSection` visibility (AC-3 scenarios "published event" and "no membership match" at component level), and `ShareEveningCard` rendering (Δ tone classes, optional Δ block). The spec's "text contains place and title" scenario is not asserted and would currently fail.
