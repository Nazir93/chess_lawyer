# Review, feat/live-now-clocks (commits 318f424..f259776), 2026-11-29

**Reviewed by**: claude-opus-5.5 (author on a different model)
**Scope**: 20 files, feature commits `318f424` + `f259776` (`git diff 318f424^..f259776`); no uncommitted changes
**Verdict**: Changes requested

## Summary

The change adds a client-only face to face chess clock (`features/clock`) owned by `HomeScreen`, an empty «Сейчас» section on Home with two CTAs, a Telegram chrome helper in the platform layer, sessionStorage restore, and i18n `now`/`clock`. The structure follows the spec well: a pure reducer with anchor-based time math, no server surface, Telegram SDK kept in `src/platform`, catalog API reused for the picker. Clock tests (17) pass and `tsc` is clean. Two issues affect real games: a player whose time already ran out can still "save" the move and gain the increment, and the opponent name pill sits in the middle of the top tap target, so a mid-game tap there opens the full-screen picker instead of pressing the clock.

## Major

### 🟠 Flag is bypassed by increment when the tap lands after time ran out, `apps/web/src/features/clock/clock-machine.ts:171-187`

**Problem**: On a tap by the active side, `commitElapsed` clamps the remaining time to 0, then the increment is added _before_ the `<= 0` check. With any increment preset (3+2, 5+3, 15+10), a tap that arrives after the remaining time reached zero but before the next `tick` produces `remainingMs = incrementMs > 0`, and play continues. The gap is up to 100 ms in the foreground and much longer when the interval is throttled (background tab, low-power mode, or the `visibilitychange` handler not yet fired).
**Why it matters**: The flag must fall when the time runs out, not after the move is completed. AC-5 says "флаг … remaining активной ≤0 после commit/tick → finished". Today a lost game turns into a continued game with +N seconds.
**Suggested fix**: After `commitElapsed`, if `remainingMs[event.side] <= 0`, return `finished` with `flaggedSide = event.side` and skip the increment. Only add the increment when the committed remaining time is still positive. Add a red test first: 3+2 preset, remaining 500 ms, tap at +600 ms, expect `finished` / flagged.

### 🟠 Opponent pill swallows top-side clock taps mid-game, `apps/web/src/features/clock/ClockScreen.tsx:206-215`

**Problem**: `.clock-opponent` sits inside the top face, centred next to the digits. Its `onPointerDown` calls `stopPropagation` and opens the picker in every status, including `running`. When the top player slaps their side to finish a move and hits the pill, the move is not registered. Instead the full-screen `OpponentPicker` replaces the clock (the `sheet === "opponent"` early return) while that player's time keeps running unseen.
**Why it matters**: This is the core interaction of the feature, and in blitz a misdirected tap can lose the game on time. The rotated top half makes the pill easy to hit.
**Suggested fix**: Let the pill open the picker only in `idle`, `paused`, or `finished`. While `running`, don't intercept the event, so the tap falls through to `onSidePointer("top")`. Alternatively, move opponent selection into the settings sheet or centre bar while running. Making the pill a real focusable `<button>` outside the face button would also fix the nested-interactive and keyboard issues (see Minor).

## Minor

### 🟡 Telegram chrome re-binds on every clock state change, `apps/web/src/features/home/HomeScreen.tsx:159` + `ClockScreen.tsx:87-98`

`onBack={() => setScreen(...)}` is a new function on each `HomeScreen` render. `ClockScreen` calls `onSessionChange` on every state change (each move, pause, or flag), which sets `HomeScreen` state, re-renders it, creates a new `onBack`, and re-runs the `bindClockChrome` effect. Each move therefore hides and shows the BackButton, toggles closing confirmation off and on, and re-enables then disables vertical swipes. This can cause visible BackButton flicker and a brief window where a swipe can close the app. Fix: memoize `onBack` with `useCallback`, or keep it in a ref inside `ClockScreen` so the chrome effect binds once on mount.

### 🟡 Swipe lock and closing confirmation apply to the whole screen, not just `running`, `apps/web/src/platform/telegram/game-chrome.ts:27-40`

AC-5 says to apply `disableVerticalSwipes` and closing confirmation only while `running`, and to remove them on pause, finish, or leave. The implementation enables both for the whole time the clock screen is mounted. Either split the binding (BackButton on mount, swipe and closing confirmation driven by `state.status === "running"`) or update the spec.

### 🟡 Wake lock is not re-acquired after returning to the foreground, `apps/web/src/features/clock/ClockScreen.tsx:100-117`

The browser releases a `WakeLockSentinel` automatically when the page is hidden. The effect only re-requests the lock when `state.status` changes, so after the app goes to the background and returns while running, the screen can sleep mid-game. Re-request the lock on `visibilitychange` → visible while running.

### 🟡 Reload loses the elapsed time of the current move, `apps/web/src/features/clock/storage.ts:17-36` / `ClockScreen.tsx:56-59`

`persistClock` stores the committed `remainingMs`, and it is called only on state changes, not on ticks. A reload or app kill mid-move restores the clock as `paused` from the last commit, so the active player gets back all the time spent on the current move. This follows the spec's wording ("persist committed"), but `pagehide` / `visibilitychange: hidden` should persist a `pauseForLeave(liveRef.current, now)` snapshot to close the gap.

### 🟡 Opponent pick is not keyboard or assistive-tech reachable, `apps/web/src/features/clock/ClockScreen.tsx:206-215`

A `<span>` with `onPointerDown` nested inside a `<button>` has no role, is not focusable, and is a nested interactive control. Screen-reader and keyboard users cannot open the picker. This conflicts with the spec's a11y line and should be fixed together with the Major above.

### 🟡 Missing tests for risky branches, `apps/web/src/features/clock/clock-machine.test.ts`

The following are not covered:

- A tap after time has expired with an increment preset (the Major bug).
- `setPreset` rejected while `running` or `paused`.
- A tap ignored in `finished` and in `paused`.
- A pause that lands at zero, which becomes `finished` rather than `paused`.
- A tap in `idle` on the top side.

There are no component or integration tests for `ClockScreen`'s Back flow (pause, `onSessionChange`, reopen shows paused) or the preset-confirm path (reset then setPreset), and these are the branching UI behaviours AC-5 and AC-4 call out.

### 🟡 Verify marked done while the checklist is unchecked, `docs/specs/0034-live-now-clocks/verify.md` vs `docs/scope/stage2.md:17`

`stage2.md` ticks "Verify it", but every box in `verify.md` is unchecked, and it expects "14 pass" while the suite has 17. Either record the verify results or untick the scope item.

## Nits

- ⚪ `apps/web/src/features/clock/format-time.ts:4-8`: between 9 901 and 9 999 ms the display shows `10.0` and then jumps to `9.9`. Consider showing tenths only when `ceil(ms/100) < 100`.
- ⚪ `apps/web/src/features/clock/storage.ts:42`: `JSON.parse(raw) as Stored` has no shape check. A malformed or old value (for example a missing `remainingMs.top`) yields `NaN` digits. A small Zod or manual guard that falls back to `null` would be safer.
- ⚪ `apps/web/src/features/auth/Bootstrap.tsx:312`: `userId ?? ""` means self is not hidden from the picker if `/v1/me` ever omits `userId`. Pass `null` instead.
- ⚪ `apps/web/src/features/auth/Bootstrap.tsx:265`: the trailing `return <HomeScreen />` now looks unreachable. Confirm and remove, or keep it as an exhaustive fallback.
- ⚪ `apps/web/src/features/clock/ClockScreen.tsx:225,234,243`: the raw glyphs `⚙ ❚❚ ▶` render inconsistently across fonts. Prefer `@lcc/ui` icons if available.
- ⚪ `apps/web/src/features/clock/ClockScreen.tsx:248-262`: the Reset button has no `aria-label`, unlike its siblings (its visible text is fine, so this is only for consistency).

## Strengths

- The pure reducer with anchor-based `liveRemaining` (`remaining − (now − startedAtPerf)`) is the right model: background throttling cannot freeze time, `visibilitychange` forces a sync, and `startedAtPerf` is never persisted.
- Boundaries are respected: the Telegram SDK is used only in `platform/telegram/game-chrome.ts`, the picker reuses `listCatalogMembers` and `fileUrl`, strings are in `@lcc/i18n`, and there is no server, OpenAPI, or env surface. Session ownership in `HomeScreen` gives the specified Back → paused → reopen behaviour.

## Test coverage

`clock-machine.test.ts` (11) covers the spec's minimum AC-5 transitions: start without increment, switch with increment, ignoring the inactive side, debounce, pause/resume anchor, flag on tick, no flag while paused, reset keeps opponent, `pauseForLeave`, and `liveRemaining`. `format-time.test.ts` (4) and `storage.test.ts` (3) cover display and restore rules. All 17 pass and `tsc --noEmit` is clean. Not covered: a tap after expiry with an increment (this hides the Major bug), the guards that reject `setPreset`/tap mid-game, and any `ClockScreen` behaviour (Back pause, preset confirm, opponent pill vs side tap, chrome binding).
