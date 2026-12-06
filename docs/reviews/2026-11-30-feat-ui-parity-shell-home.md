# Review, feat/ui-parity-shell-home (feature 43 / spec 0041), 2026-11-30

**Reviewed by**: claude-opus-5.5 (author on a different model)
**Scope**: 36 files (scoped to `apps/web`, `packages/ui`, `packages/i18n`, spec 0041, scope, Q25), branch vs `main` (merge base `267aa9d`), 6 commits
**Verdict**: Changes requested

## Summary

The change replaces the hand-rolled text navigation with the shared `TabBar` / `AppHeader`, forces the dark Emerald theme, swaps the UI font to Montserrat, and rebuilds Home, Events, Rating, Profile, Catalog and Inbox around card layouts. It stays client-only (no new `/v1` paths, no server imports, strings in `@lcc/i18n`), and the shared-component work in `packages/ui` is clean. The headline problems are regressions introduced by moving things around: «Мои мероприятия» is no longer reliably reachable, the clock's new header ignores the safe area and overflows the viewport, and the push banner moved to the inbox lost its opt-out check and its error mapping.

## Major

### 🟠 «Мои мероприятия» (S11) reachable only when recent results exist, `apps/web/src/features/home/HomeScreen.tsx:308-316`

**Problem**: The old Home had an unconditional «Мои мероприятия» link (`myEvents.open`). It was removed, and the only remaining entry point (`setScreen({ kind: "myEvents" })`) is the «Все прошедшие встречи» button, which is rendered only inside the `recent ? … : …` branch. Profile's new menu has no S11 item, and Events has none either.
**Why it matters**: A member in a club with no published results yet (or a fresh staging/prod), or simply whenever `recentResults` is null, has no way to see their registrations, waitlist position or past attendance. The waitlist tab is where a member checks whether they're still queued, so this is a functional loss, not cosmetics.
**Suggested fix**: Keep a stable S11 entry outside the conditional (e.g. a `SettingsRow` in the Profile menu and/or a link under «Предстоящие» on Home), and keep «Все прошедшие» as an additional shortcut.

### 🟠 Clock `AppHeader` overflows the viewport and ignores the top safe area, `apps/web/src/features/clock/ClockScreen.tsx:200` + `packages/ui/src/components.css:549-556`

**Problem**: `.lcc-header` now has `margin: 0 calc(var(--lcc-space-4) * -1)` and its `var(--lcc-safe-top)` padding was removed. Both changes assume the header sits inside `.app-shell`, which provides horizontal padding and safe-top. `.clock-screen` is `position: fixed; inset: 0` with no padding, so on the clock the header extends 16px past each edge (the Back button starts about 4px off-screen on the left, the bell is clipped on the right) and sits under the notch / Telegram fullscreen status area. The old `.clock-back` used `top: max(0.5rem, env(safe-area-inset-top))` precisely for this.
**Why it matters**: On iOS PWA and Telegram fullscreen, the only exit from the clock is partly under the status bar and partly clipped. The verify run on a desktop browser at `127.0.0.1` wouldn't show it.
**Suggested fix**: Don't bake the page gutter into the shared primitive. Either keep safe-top/gutter handling in the consumer (e.g. an `.app-shell > .lcc-header` rule in `apps/web/src/styles.css`), or give `.clock-screen` padding for the safe area and wrap its header so the negative margin cancels out. Check on a notched device or in the Telegram fullscreen emulator.

### 🟠 Inbox push banner ignores the webPush opt-out and collapses every error into «установите приложение», `apps/web/src/features/notifications/NotificationsScreen.tsx:89-103`

**Problem**: The banner moved from Home to the inbox, but two behaviours were dropped along the way.

1. The old Home gated the banner on the user's `webPush` preference (`webPushPref && isPushSupported() && !pushDeviceOn`). The new `showPushBanner = isPushSupported() && !pushOn` doesn't check the preference, so a member who turned web push off in Profile is still nagged on every inbox visit.
2. `onEnablePush` maps every `enableWebPush()` failure to `inbox.pushBannerNeedInstall`. `enableWebPush` returns distinct `denied` / `api` / `network` reasons (`platform/pwa/push.ts:108-153`), and the old code mapped them to `notificationPrefs.webPushDenied` / `webPushError`. Now an installed-PWA user who denied permission is told to install the app, which they already did.
   **Why it matters**: It ignores a preference the member set explicitly, and the error message is wrong at the exact point where they need to know whether to change OS permissions. This is branching error handling with no test.
   **Suggested fix**: Load `notificationPrefs.webPush` (via the existing prefs API or a prop) and include it in `showPushBanner`. Restore the per-reason toast mapping. Ideally lift the reason→message mapping into one helper next to `enableWebPush` so Profile and Inbox can't drift apart again.

## Minor

### 🟡 «Все прошедшие встречи» opens the upcoming tab, `apps/web/src/features/home/HomeScreen.tsx:312` / `apps/web/src/features/events/MyEventsScreen.tsx:28`

AC-4 says the button goes to «MyEvents / past». `MyEventsScreen` always starts on `"upcoming"` and has no initial-tab prop, so the label and the destination disagree. Add an `initialTab` prop and pass `"past"`.

### 🟡 «Записаться» CTA shown regardless of registration state, `apps/web/src/features/events/EventsScreen.tsx:445`, `apps/web/src/features/home/HomeScreen.tsx:239`

Every upcoming card now says «Записаться», including events the member already joined, full events and `registration_closed` ones. Spec AC-4 asks for it on the Home card, but the Events list change goes beyond the spec, and the list/home payloads carry no `myRegistration` (only `EventDetail` does). It still navigates to detail, so nothing breaks, but the label is wrong for registered members. Consider «Открыть» when status isn't `published`, and record the Home limitation in the spec as Assumed.

### 🟡 TabBar's active tab is a no-op on sub-screens, `apps/web/src/features/events/EventsScreen.tsx:376`, `apps/web/src/features/profile/ProfileScreen.tsx:351,395,428`

The `onChange` handlers ignore the active id. On event detail, tapping «Мероприятия» doesn't return to the list. On Profile edit/notifications/privacy, tapping «Профиль» doesn't return to the profile root. Standard tab-bar behaviour (and the refs) is "tap active tab → go to tab root". Handle the active id by resetting `view` / `mode`.

### 🟡 Win-rate calculation duplicated, `apps/web/src/features/home/HomeScreen.tsx:266-276` vs `apps/web/src/features/rating/MemberRatingBlock.tsx:10-14`

`MemberRatingBlock` has a `winRatePct` helper and Home inlines the same formula. Small, but it's exactly the "don't copy rules into two places" pattern AGENTS.md forbids. Export the helper from `features/rating/format.ts` and reuse it (and give it a unit test, since 0/0 is a branch).

### 🟡 "Best place" computed from a possibly partial history, `apps/web/src/features/rating/MemberRatingBlock.tsx:33-36`

`bestPlace` is derived client-side from whatever `tournamentHistory` page the catalog endpoint returned. If that list is capped or paginated, the label «лучшее — N-е» can be wrong. Confirm the endpoint returns the full history, or move the stat to the server/contract.

### 🟡 Theme hook leaves dead platform code and unused state, `apps/web/src/platform/theme.ts:18`, `apps/web/src/platform/pwa/theme.ts`

`readSystemColorScheme` / `subscribeSystemColorScheme` are now unused, and `readTelegramColorScheme` is used only by its own test. `useState("dark")` with no setter is a constant. That's fine for the slice, but the future light toggle will need these, so either delete the dead functions or leave a short note in the spec follow-up that they're the hook points. Make it a constant until the toggle exists.

### 🟡 Visibility toggles save instantly inside a form that has a «Сохранить» button, `apps/web/src/features/profile/ProfileScreen.tsx` (edit mode)

Visibility switches are now on the edit screen next to fields that only persist on «Сохранить», but they still PATCH immediately. Users will assume «Сохранить» covers them, or that leaving with Back discards them. Move them to the privacy sub-screen, or add a hint.

## Nits

- ⚪ `apps/web/src/features/events/EventsScreen.tsx:~172`, `other ?? upcomingRes.data.items[0]`: a completed event is never in the upcoming list, so the fallback is redundant.
- ⚪ `apps/web/src/features/profile/ProfileScreen.tsx:244-246`, the provisional `"?"` suffix and the `RatingScreen` `"+"` count suffix are literal strings outside `@lcc/i18n`.
- ⚪ `apps/web/src/styles.css:530`, `.clock-back` is now dead CSS.
- ⚪ `packages/i18n/src/index.ts`, `events.standingsCta` duplicates `standingsTitle`, and `clubRating.gamesCount` / `tournamentsCount` hard-code one Russian plural form («34 партий», «1 турнира»). That's fine for a parity pass, but plural rules belong in i18n before English.
- ⚪ `apps/web/src/features/home/HomeScreen.tsx`, `StandingsRow wdlLabel=""` renders an empty meta span. Make `wdlLabel` optional in the primitive.
- ⚪ `apps/web/AGENTS.md`, the Home bullet still says "link to my events; reminder + webPush prefs; P03 push explain CTA" (for `/sync`).

## Strengths

- Navigation is now one shared `TabBar` / `AppHeader` instead of five copy-pasted `.bottom-nav` blocks. The bell badge (`99+` cap, hidden at 0) lives in the primitive and is wired consistently into nested screens.
- The slice respects its boundaries: no new `/v1` paths, no server imports, Telegram calls stay in `platform/*`, all new copy goes through `@lcc/i18n`, and the font swap updates `sync-fonts`, the OFL licence file and the contrast test together.
- `WdlBar` stays backward compatible (new labels are optional), handles the zero-games case with an explicit empty segment, and keeps the accessible `aria-label` summary.

## Test coverage

Tests added: `usePlatformTheme` returns dark (AC-1), a CSS-substring check for the `WdlBar` classes and the Montserrat token, and i18n key snapshots. These pin the configuration but none of the new branching logic. Untested new logic: the push banner's visibility and error mapping (Major above), `winRatePct` / the Home inline formula (0/0 branch), `bestPlace` selection, `WdlBar` segment-width math and the zero state, `AppHeader` badge rendering (0 / n / >99), and the `TabBar` `onChange` routing per screen. The `wdl-bar.test.ts` CSS-`toContain` assertions would pass even if the component stopped using those classes. A small render test of `WdlBar` (widths for 2/1/1 and 0/0/0) and `AppHeader` (badge states) in `packages/ui` would give real protection. Layout regressions like the clock safe-area issue need a device or mobile-viewport check in `/check verify`, not unit tests.
