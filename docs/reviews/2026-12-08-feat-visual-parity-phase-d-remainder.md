# Review, feat/visual-parity-phase-d-remainder, 2026-12-08

**Reviewed by**: Claude Opus 5.5 (author on Composer / Cursor Auto)
**Scope**: 10 files (9 in commit `6adf2d1` + untracked `apps/web/src/styles-parity.test.ts`), branch vs `main` (merge base `0d008b7`) plus uncommitted
**Verdict**: Blocked

## Summary

This branch finishes spec 0057 Phase D. Invite (S03), Application (S04/S05) and the PWA install prompt (P02) now use `shell--auth`, plus new soft-card `auth-panel` / status badge / message card / numbered install-steps CSS. It also adds Russian copy in `packages/i18n`, with no new APIs and no VibeChess branding. The JSX changes are clean and tightly scoped. They also quietly fix a real Rules-of-Hooks crash in `ApplicationFlow`.

The headline problem is in CSS. Without `box-sizing: border-box`, the new `.shell--auth` and `.auth-panel` rules make every auth/entry screen wider than a phone viewport. This regresses the splash, login, visitor, offline and error screens that were already verified. The remaining findings are install-copy accuracy, the install CTA on iOS, and test/commit hygiene.

## Blockers

### 🔴 `shell--auth` / `auth-panel` overflow the viewport on every phone width, `apps/web/src/styles.css:1087` and `apps/web/src/styles.css:1101-1104`

**Problem**: `.shell` has horizontal padding `var(--lcc-space-5)` (24px each side). The new `.shell--auth` adds `width: 100%`. There is no global `box-sizing: border-box`: I grepped `apps/web/src/**/*.css` and `packages/ui/src/**/*.css`, and `main.tsx` imports only theme, components and styles CSS. So the box is 100% + 48px wide. `.auth-panel` has the same problem: `width: min(22rem, 100%)` + 16px padding + 1px border. I reproduced the rules in an isolated page (same values, `body { margin: 0 }`, plain `#root`):

| Viewport | `main.shell--auth` width | `.auth-panel` right edge | document scrollWidth |
| -------- | ------------------------ | ------------------------ | -------------------- |
| 320      | 368                      | 377                      | 377                  |
| 375      | 423                      | 409                      | 423                  |
| 414      | 462                      | 424                      | 462                  |

**Why it matters**: Every screen using `shell--auth` scrolls horizontally and sits off-center on phones. That covers splash, PWA login, openTelegram, offline, error, suspended, visitor, restricted, invite, application and install, so it is the first thing every new member sees in the Mini App and the PWA. At ≥ ~496px the `max-width: 28rem` cap hides the bug. That is probably why a desktop-width staging check passed. This is a regression on Phase D screens that were already verified, inside a PR whose only purpose is layout parity.

**Suggested fix**: Add `box-sizing: border-box` to `.shell--auth` and `.auth-panel`. A global `*, *::before, *::after` reset in `@lcc/ui/theme.css` would also work, but it has a wider blast radius, so re-check the other screens if you take that route. Alternatively, drop `width: 100%` on `.shell--auth`, since `max-width` + `margin-inline: auto` is enough. Re-verify on a 320/375 px viewport (Telegram iOS + Android) and note that in `verify.md`.

## Minor

### 🟡 `place-content: start center` changes vertical alignment of already-verified auth screens, `apps/web/src/styles.css:1084`

**Problem**: `.shell` centres content vertically (`place-content: center`). The `.shell--auth` override now top-aligns every auth screen: splash, offline, suspended, error, restricted and openTelegram, not just the Phase D remainder screens.
**Why it matters**: The splash/loading screen (ref 01) and the single-message empty states will now hug the top. The `verify.md` notes for this phase only cover S03–S05/P02.
**Suggested fix**: Confirm that this is intended for splash/offline and record it in `verify.md`. Otherwise, scope the top alignment to a modifier used only by the form screens (for example `shell--auth-form`).

### 🟡 Primary install CTA is a no-op on iOS Safari and unreliable in Telegram's in-app browser, `apps/web/src/features/auth/InstallPrompt.tsx:48-50`, `:105-108`

**Problem**: iOS never fires `beforeinstallprompt`, so on iOS `deferred` is always null. The primary button is therefore «Открыть в браузере телефона» → `window.open(location.href, "_blank")`. In Safari this just opens a duplicate tab of the same page. Inside Telegram's in-app browser, `window.open` usually stays in Telegram's webview rather than handing off to Safari/Chrome. iOS step 1 says «кнопка ниже поможет», which promises a handoff the code cannot guarantee.
**Why it matters**: On the main target platform (iPhone), the most prominent action does nothing useful, and that undercuts the copy-URL path that actually works.
**Suggested fix**: Show «Открыть в браузере» only when `inTelegramBrowser` is true, and make «Скопировать адрес» the primary action there. Remove "кнопка ниже поможет" from step 1, or make it conditional.

### 🟡 iOS install copy is partly inaccurate or version-specific, `packages/i18n/src/index.ts:153-155`

**Problem**: Step 1 says «Другие браузеры на iPhone не ставят приложение». That has been false since iOS 16.4, when Chrome, Edge and Firefox on iOS gained Add to Home Screen. Step 2 («кружок с тремя точками (⋯)» in the address bar) describes only the newest Safari layout. On iOS ≤ 18 «Поделиться» is a toolbar button, not a menu item.
**Why it matters**: Users get wrong instructions for a flow (P02) that already has many drop-off steps.
**Suggested fix**: Use version-neutral wording, for example «Нажмите «Поделиться» (в панели Safari или в меню ⋯)». Drop or soften the claim about other browsers.

### 🟡 Non-iOS, non-Android devices are labelled «На Android», `apps/web/src/features/auth/InstallPrompt.tsx:91-96`

**Problem**: The platform branch is `ios ? … : android`, so desktop Chrome/Edge/Firefox users see the «На Android» heading and Android steps.
**Suggested fix**: Add a neutral fallback heading (for example «В браузере»), or reword the Android steps generically.

### 🟡 Copy-to-clipboard failure is silent, and "copied" never resets, `apps/web/src/features/auth/InstallPrompt.tsx:39-46`

**Problem**: `copyUrl` swallows errors. Clipboard writes often fail in Telegram's in-app browser, which is exactly where the hint tells the user to copy. Success now has feedback (`copyUrlDone`), but failure has none. `copied` also stays true forever.
**Suggested fix**: On failure, show the URL in a selectable field or a short error string from i18n. Reset `copied` after a few seconds or on the next click.

### 🟡 Soft-card chrome duplicated a third and fourth time instead of reused, `apps/web/src/styles.css:1101-1109`, `:1179-1185`, `:1225-1236`

**Problem**: `.auth-panel`, `.application-messages__item` and `.install-steps` each re-declare the same border (`color-mix … 70%`), radius (`calc(xl + 2px)`), surface and shadow. `.home-card` (`styles.css:119`) and two other blocks already carry near-identical values, with slightly different 65% / 6% shadow numbers.
**Why it matters**: AC-2 says to prefer `@lcc/ui` primitives and tokens. Five drifting copies of the card chrome make Phase F polish and the light-theme check harder.
**Suggested fix**: Extract one shared soft-card class or a `--lcc-card-*` token set (ideally in `@lcc/ui`) and compose it in the new classes.

### 🟡 Test file and docs are not committed; CSS test asserts text, not layout, `apps/web/src/styles-parity.test.ts`

**Problem**: `styles-parity.test.ts`, `docs/scope/*` and `verify.md` are untracked or modified in the working tree, so the PR as pushed would not contain the test the scope cites. The test itself regex-matches substrings of `styles.css` (`max-width`, `border-radius`, …). It would pass with the overflow blocker above, and it breaks on harmless reformatting.
**Suggested fix**: Commit the files. If you keep a CSS guard, assert the property that actually matters (for example `box-sizing: border-box` on `.shell--auth` / `.auth-panel`). Treat the 320/375 viewport check in `/check verify` as the real gate.

### 🟡 Rules-of-Hooks fix has no guard against recurrence, `apps/web/src/features/application/ApplicationFlow.tsx:213-220`

**Problem**: On `main`, `if (showInbox) return …` ran before `useEffect`, so tapping «Уведомления» on the status screen crashed with "Rendered fewer hooks than expected". This branch fixes it correctly by moving the early return below all hooks. However, `packages/config` has no `eslint-plugin-react-hooks`, and `apps/web` has no component tests, so nothing prevents a regression. The fix is also not mentioned in the commit or `verify.md`.
**Suggested fix**: Enable `react-hooks/rules-of-hooks` in the shared ESLint flat config. A follow-up via `/test` or the config owner is fine. Mention the fix in the PR/CHANGELOG.

### 🟡 Raw ISO timestamp shown to users in message cards, `apps/web/src/features/application/ApplicationFlow.tsx:303`

**Problem**: `{m.createdAt}` renders the API string as-is (for example `2026-12-08T15:52:00.000Z`). This predates the branch, but the line was restyled into a dedicated `application-messages__time` element.
**Suggested fix**: Format it with the existing date helpers / `Intl.DateTimeFormat("ru-RU")` used elsewhere in the app.

## Nits

- ⚪ `apps/web/src/styles.css:1112-1114`: `.auth-panel.invite-form { margin-inline: auto }` is redundant; `.auth-panel` already sets it.
- ⚪ `apps/web/src/features/auth/InstallPrompt.tsx:82-83`: the eyebrow sits below the `h1` here but above it on Invite/Application, which makes the hierarchy inconsistent across Phase D screens.
- ⚪ `apps/web/src/styles.css:1157-1161`: `withdrawn` uses the danger palette like `rejected`, even though it is the member's own neutral action; the muted default would fit better.
- ⚪ `apps/web/src/features/application/ApplicationFlow.tsx:291-295` and `InstallPrompt.tsx:90`: `aria-label` duplicates a visible eyebrow; `aria-labelledby` pointing at the eyebrow avoids two copies of the string.
- ⚪ `docs/scope/stage2.md:389`: the «Build it» line now names only `feat/visual-parity-phase-d-remainder`, which overwrites the Phase A branch history; consider listing both.

## Strengths

- The `showInbox` early return in `ApplicationFlow` was moved below all hooks. That fixes a real crash on `main` with a minimal change.
- The JSX diff is tightly scoped. Behaviour, API calls, consent flow and state machine are untouched. Only class names, wrappers and the `TextField` `hint` (an existing `@lcc/ui` prop) changed, and that respects "no new APIs".
- All new strings live in `packages/i18n` (Russian only), with no VibeChess copy. Every token used (`--lcc-success`, `--lcc-danger`, `--lcc-text-2xl`, `--lcc-font-display`, …) exists in `@lcc/ui/theme.css` for light and dark themes, and there are no ad-hoc hex values (AC-2, AC-4).
- The consent checkboxes moved to a `label > input + span` layout. That keeps the whole row as the click target and is better for accessibility than the previous inline text.

## Test coverage

Tests ran locally: `@lcc/web` `styles-parity.test.ts` (1/1) and `@lcc/i18n` (16/16) pass. The i18n test pins the new keys. The CSS test only checks stylesheet text, so it misses the overflow regression.

`apps/web` has no component-test harness (all 27 existing tests cover pure logic). Given that, the presentational JSX changes are reasonably left to `/check verify`. The untested logic is the `InstallPrompt` platform branching (iOS / Android / desktop, `deferred` vs open-in-browser, copied state) and the hooks-order fix in `ApplicationFlow`. The first could be pulled into a small pure helper (for example `installGuideFor(ua, hasDeferred, inTelegram)`) and unit-tested. The second is best guarded by the `react-hooks` lint rule. Re-run `/check verify` at 320/375 px once the blocker is fixed, because that is the gate that would have caught it.
