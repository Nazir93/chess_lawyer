# Review, feat/home-event-card-ref-04, 2026-12-10

**Reviewed by**: claude-opus-5.5 (author on a different model)
**Scope**: 20 files, uncommitted (working tree vs `HEAD`)
**Verdict**: Changes requested

## Post-review fixes (same session)

- Major 1: `canReadCatalogMember` allows self when `showInCatalog=false`; catalog `getOne` uses it; domain tests added.
- Major 2: `inboxPushBannerKind` takes `iosLike`; iOS tabs without Push still get `install`; desktop without Push stays `hidden`.
- Minor: Profile `InstallPrompt` `onDone` no longer persists `pwaBannerDismissed`; medals use `plurals.medals`; dropped `professionInviteHint` product promise (keep admin-only visibility hint).

## Summary

This gap-fill closes reference parity items across P02, S06, S13, S15, S16 and Sprint. The install guide now picks its primary button from a pure helper, the S15 profile gets a PWA banner that opens the guide plus own tournament/game history, the S16 inbox shows either "install" or "enable push", S13 shows a medal count, and Sprint gets a start lobby. The extracted helpers are small, pure and tested, and typecheck, lint and the full web suite (141 tests) and i18n suite (21 tests) pass. There are two real problems. Own history on S15 disappears for members who hid themselves from the catalog, because it reuses the catalog endpoint, and that endpoint returns 404 for hidden members. The S16 "install to get push" banner is gated on the Push API being present, which most likely means it never shows on iPhone, the one platform where installing is actually required for push.

## Major

### 🟠 Own S15 history vanishes when the member hides from the catalog, `apps/web/src/features/profile/ProfileScreen.tsx:102`

**Problem**: `load()` fetches own history via `getCatalogMember(selfUserId)`. On the server, `CatalogService.getOne` (`apps/server/src/modules/profiles/application/catalog.service.ts:123-131`) throws `catalog_member_not_found` for any non-admin viewer when the target has `showInCatalog = false`. That includes the member looking at their own profile. The client ignores the failure (`if (catalog.ok)`), so the tournament and game lists render empty without any message.
**Why it matters**: Q03 says tournament history is always visible to members, and that hiding from the catalog is a separate choice. A member who uses the 152-FZ privacy toggle loses their own history on S15. That looks like data loss, and nothing tells them why. Admins see their history, regular members do not, so the behaviour also differs by role.
**Suggested fix**: Read own history through a self-scoped path. One option is a `/v1/me/...` read, or putting `tournamentHistory`/`games` on `MyProfile` via `MEMBER_RATING_PORT`, which needs a small spec or `/architect` note because 0047 listed "Own history on S15" as out of scope and as a follow-up. The other option is to have `getOne` bypass `showInCatalog` when `viewer.userId === userId`, with masking left unchanged. Either way, add a test for the hidden-self case.

### 🟠 S16 "install for push" banner likely never shows on iPhone, `apps/web/src/features/notifications/push-banner.ts:10`

**Problem**: `inboxPushBannerKind` returns `hidden` whenever `pushSupported` is false. It returns `install` only when the Push API exists and the app is not standalone. On iOS Safari, `PushManager` and `Notification` are exposed only to Home Screen web apps, not to browser tabs, so `isPushSupported()` is false exactly when the user still needs to install. On Android Chrome, the Push API exists in a tab, so the banner does show there. The test "hides when the browser has no push API" (`push-banner.test.ts:49`) with `standalone: false` encodes this case as correct.
**Why it matters**: The S16 reference behaviour ("Установите приложение, чтобы получать push на заблокированном экране") targets iOS first. As written, iPhone users never see the install prompt in the inbox. After this change the profile banner can also be dismissed for good (see the Minor finding below), so iPhone users may be left with no post-login way back to the guide.
**Suggested fix**: When not standalone, decide `install` from "could get push once installed" rather than from "Push API present now". For example, return `install` when `!standalone && (pushSupported || isIosLike)`, with the iOS detection kept in `platform/pwa`. Keep `hidden` for a non-standalone desktop browser without push. Update the test matrix and check on a real iPhone during `/check verify`, because I am inferring this from known Safari behaviour, not from a device run.

## Minor

### 🟡 Opening the guide from the S15 banner dismisses the banner for good, `apps/web/src/features/profile/ProfileScreen.tsx:496`

`InstallPrompt` has no back control. Its only exits are "Установить" and "Позже" (`skip`), and both call `onDone`. In Profile, `onDone` runs `onDismissPwa()`, which persists `pwaBannerDismissed: true` on the server. `skip` also sets the P02 `lcc.pwaInstallDismissed` local flag. A user who taps "Как установить", reads the steps and taps "Позже" has therefore dismissed the banner permanently. Make `onDone` return to `home` without dismissing, and only dismiss on the explicit "Скрыть" or after a successful install. Optionally give `InstallPrompt` an `onBack` so in-app entry points do not reuse `skip` semantics.

### 🟡 Russian plural wrong for the medal count, `packages/i18n/src/index.ts:718`, `apps/web/src/features/rating/MemberRatingBlock.tsx:87`

The code only branches on `=== 1`, so 5 renders as "5 медали" and 21 as "21 медали". The package already has `Intl.PluralRules("ru")` plumbing (`plurals.seats_*`, `pluralCategory`). Add `plurals.medals_one/few/many` and route `t("plurals.medals")` through the same path, plus a unit test for 1, 2, 5 and 21.

### 🟡 "Medal" means first place only, unlike the rest of the app, and is undercounted, `apps/web/src/features/rating/first-places.ts:1`

Across the project, "medals" means places 1–3 (specs 0035 AC-3, 0041 AC-4, 0050 AC-4, `RatingRow` rank ≤ 3). `countFirstPlaces` redefines it as `place === 1` on S13/S15. The comment says "Assumed", but no spec records that assumption, only the gap log does. The count is also computed from `tournamentHistory`, which the server caps at 20 recent tournaments (`member-public-read.service.ts:45`), while the "N турнира" label next to it uses the full `rating.tournamentsCount`. Pick one definition and record it as `Assumed` in a spec, either 0047 or a new one. Either label it accurately (for example "побед в турнирах" for first places) or count places 1–3. Note the cap, or move the count server-side if it must be exact.

### 🟡 P02 open-in-browser rule reversed without a spec update, and the iOS copy overpromises, `apps/web/src/features/auth/InstallPrompt.tsx:92`, `packages/i18n/src/index.ts:155`

`preferOpenBrowser = ios` now makes "Открыть в браузере" the primary button and shows it on every iOS browser. Spec 0057's verify note and `apps/web/AGENTS.md` both record "copy-URL primary, open-in-browser only inside Telegram". Spec 0006 AC-6 does list "Open in browser" for iOS, so the change can be justified, but the newer decision needs to be updated, not silently reversed. Step 1 also says "кнопка ниже сделает это за вас" (open in Safari). `window.open(..., "_blank")` opens a new tab in the current browser: Chrome or Firefox on iOS, or a redundant Safari tab when the user is already in Safari. It does not reliably hand off to Safari, and from a Mini App webview it may not leave Telegram at all. Soften the copy, or keep open-browser primary only for `inTelegramBrowser`, and record the decision in 0057 or 0006.

### 🟡 Install button cannot appear when the guide is opened from Profile or Inbox, `apps/web/src/features/auth/InstallPrompt.tsx:29`

`beforeinstallprompt` fires once per page load, usually long before the user opens Profile or Inbox. Nobody captures it globally (it is only listened for inside `InstallPrompt`'s effect), so `deferred` stays null on these new entry points. Android Chrome users get "Скопировать адрес" as the primary button instead of "Установить". To fix it, capture and `preventDefault` the event once in `platform/pwa` at startup and expose it to `InstallPrompt`.

### 🟡 Profession hint adds a product promise that is not in the ТЗ, `packages/i18n/src/index.ts:767`

`professionInviteHint` ("Укажите — пригласим на закрытые турниры и встречи с коллегами") tells members their profession will be used to target invitations. ТЗ S15 and Q03 only cover visibility (admin-only by default). Under 152-FZ purpose limitation, the purpose stated next to a personal-data field should match the actual processing, and this reads as copy carried over from the reference. Confirm it with the product owner or drop it.

## Nits

- ⚪ `apps/web/src/features/auth/InstallPrompt.tsx:147`: `installTelegramBrowserHint` now always renders and says "Если кнопка открыла страницу внутри Telegram…". On desktop and Android Chrome no such button is shown. Consider rendering it only when `openBrowserVisible`.
- ⚪ `apps/web/src/features/notifications/NotificationsScreen.tsx:126`: in-inbox `InstallPrompt` replaces the whole screen with no `AppHeader` or back, and "Позже" sets the P02 dismiss flag as a side effect.
- ⚪ `apps/web/src/features/profile/ProfileScreen.tsx:102`: the catalog fetch is awaited before the push subscription probe, which delays `pushDeviceOn` for no reason. Run it in parallel or fire and forget like the push probe.
- ⚪ `packages/i18n/src/index.ts:815-816`: `inbox.pushBannerCta` and `inbox.pushBannerNeedInstall` are now unused.
- ⚪ `apps/web/src/features/profile/ProfileScreen.tsx:353-354`: two stacked muted hints under one field. "По умолчанию… не показывается" stays visible even after the member turns `visProfession` on. Consider swapping the text based on the flag.
- ⚪ `apps/web/AGENTS.md:11`: the P02 line ("copy-URL primary, open-in-browser only inside Telegram") is now stale. Leave it for `/sync` once the decision above is settled.

## Strengths

- Branching UI decisions are pulled out of JSX into small pure helpers (`installPrimaryAction`, `inboxPushBannerKind`, `shouldShowPwaBanner`, `countFirstPlaces`), each with co-located tests. That makes the routing auditable and the iOS banner gap easy to fix in one place.
- `SettingsSwitchRow` gains an optional `description` without breaking existing callers. The new CSS uses design tokens and `min-width: 0` for wrapping.
- The Sprint lobby is cleanly separated from Mate in 1, which still starts automatically, and the stale `now` on start is safely clamped by `elapsedMs`. The i18n parity tests assert meaning (regex on key words) rather than exact strings, so they survive copy edits.
- No new domain rules land in React beyond display derivation. Strings all go through `@lcc/i18n`, and no brand or face assets from the reference were introduced.

## Test coverage

New pure helpers are covered: install CTA (6 cases), inbox banner kind (5), PWA banner (3), first places (3), plus i18n key assertions. I re-ran them locally and they are green, along with the full web suite (37 files, 141 tests), the i18n suite (21 tests), typecheck for web, ui and i18n, and ESLint on the touched paths. Not covered:

- The iOS case for `inboxPushBannerKind` (Push API absent and not standalone). The current test asserts the likely-wrong outcome.
- The medal plural choice. A test for 5 or 21 would have caught the plural bug.
- The S15 own-history path for a member hidden from the catalog. This needs a server test on `getOne` with `viewer === target` and `showInCatalog: false`, or a test on whatever self endpoint replaces it.
- The Profile install-mode `onDone` side effect (it dismisses the banner) and the Sprint idle-to-lobby-to-running wiring. Both are UI wiring, so `/check verify` should exercise them.
