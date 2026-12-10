# Review, feat/clock-custom-control, 2026-12-10

**Reviewed by**: Sonnet (author on Composer)
**Scope**: 12 changed files plus 2 untracked paths (`presets.test.ts`, `docs/specs/0063-clock-custom-control/`), branch vs main (merge-base `079f3fd`, includes uncommitted work)
**Verdict**: Changes requested (majors addressed: validate custom before confirm; prettier on machine/storage)

## Summary

Adds a client-only custom Fischer time control (base minutes plus increment seconds) to the face-to-face clock. It adds a `custom` preset id, a `setCustomControl` reducer event, clamp helpers, sessionStorage restore, a settings-sheet form and i18n strings. The reducer, persistence and unit tests are clean, and the 25 clock tests plus typecheck pass. The main problems are in the UI layer. An invalid custom value entered while a game is running or paused passes through the destructive "reset" confirm and then silently does nothing except wipe the game. `format:check` also fails on two changed files.

## Major

### 🟠 Invalid custom values still trigger the destructive reset confirm and wipe the game, `apps/web/src/features/clock/ClockScreen.tsx:197`

**Problem**: `applyCustom` does not validate before branching on status. With a running or paused game, any input (for example base `0`, base empty, or increment `99`) is stored as `pendingControl` and opens the confirm sheet. On confirm (lines ~394-416) the handler runs `reset` first, then `setCustomControl`. The reducer rejects the invalid control (`controlFromCustom` returns null), so the result is a reset clock on the old control. The invalid input is never reported.
**Why it matters**: The member loses an in-progress game with no feedback, because of a typo. This violates AC-2 (invalid input rejected without changing state) and the AC-3 confirm path. The idle path is also silent: the sheet closes as if applied.
**Suggested fix**: Validate with `controlFromCustom` (or the clamp helpers) in `applyCustom` before anything else. On failure, keep the sheet open and show an inline localized error, without opening the confirm. Only store a validated control (the parsed ms values or rounded numbers) in `pendingControl`.

### 🟠 `format:check` fails on changed files, `apps/web/src/features/clock/clock-machine.ts`, `apps/web/src/features/clock/storage.ts`

**Problem**: `prettier --check` reports style issues in both files. `pnpm format:check` is a project gate in CI per AGENTS.md.
**Why it matters**: CI goes red on this branch.
**Suggested fix**: Run Prettier on the two files and commit the result.

## Minor

### 🟡 Input coercion is lenient and silent, `apps/web/src/features/clock/ClockScreen.tsx:198`

**Problem**: `Number("")` is `0`, so an empty increment field is accepted as a valid 0 increment. An empty base is rejected, so the two fields behave differently. Decimals such as `2.5` are rounded to 3 without telling the user (`Math.round` in the helpers).
**Why it matters**: Surprising behavior; the user does not get the control they typed.
**Suggested fix**: Treat empty or non-integer input as invalid (part of the validation above). Alternatively document and display the rounding.

### 🟡 Restored custom control is not validated, `apps/web/src/features/clock/storage.ts:58`

**Problem**: For `presetId === "custom"`, `parsed.control` is passed to `createCustomClockState` unchecked. `remainingMs` is also restored unchecked. Malformed or out-of-range sessionStorage values (non-numbers, negative or huge numbers) flow into the clock and the label. It is the same-origin session, so the risk is low, but the new code is the first place where arbitrary control values are accepted as the state of record.
**Why it matters**: NaN or garbage times can break the display and the flag logic until the tab session ends. The AC-2 clamps are bypassed on reload.
**Suggested fix**: On load, re-validate custom controls via `controlFromCustom` (converted back to minutes and seconds) or an equivalent check on ms. Fall back to the default preset on failure. Also check that `remainingMs` values are finite and non-negative.

### 🟡 Bounds duplicated between UI and domain helpers, `apps/web/src/features/clock/ClockScreen.tsx:361-376`

**Problem**: The inputs hardcode `min={1} max={180}` and `min={0} max={60}`. The same values live in `CUSTOM_BASE_MIN_*` and `CUSTOM_INC_SEC_*` in `presets.ts`. The AGENTS.md rule says not to copy rules into two places.
**Why it matters**: If the Assumed clamps change (they are an open assumption in the spec), the UI and the reducer drift apart.
**Suggested fix**: Import the constants and use them for the input attributes.

### 🟡 Test gaps around the UI and persistence edge cases, `apps/web/src/features/clock/`

**Problem**: `TESTS=configured`. The reducer path (`setCustomControl` apply, reject, reset) and the clamp helpers are covered. Not covered:

- the `ClockScreen` custom apply path, including the pending-confirm custom branch (where the finding above lives);
- `setCustomControl` while running or paused being ignored by the reducer;
- upper and lower boundary acceptance inside the reducer;
- `loadClock` with a malformed `custom` control;
- rounding of fractional input.

**Why it matters**: The riskiest branch (confirm then apply) has no test.
**Suggested fix**: Add a reducer test for the blocked-while-running case, a storage test for a malformed custom payload, and a component test (or extracted pure function test) for validate-before-confirm.

## Nits

- ⚪ `apps/web/src/features/clock/clock-machine.ts:123`, `idleBlocked` returns true when the clock is _not_ idle. A name like `isInProgress` reads better.
- ⚪ `apps/web/src/features/clock/presets.ts:46`, `clampBaseMinutes` / `clampIncrementSeconds` reject (return null) rather than clamp. `parse*` or `validate*` would be more accurate. The spec also says "clamps" but means rejection.
- ⚪ `apps/web/src/features/clock/ClockScreen.tsx:56-57`, custom fields start at `"5"` / `"3"` regardless of the current control. Prefilling from `state.control` when the settings sheet opens would be friendlier.
- ⚪ `docs/scope/stage2.md`, the "Review it (fresh model)" box is already ticked in the diff under review. It should be ticked after this review lands.

## Strengths

- The reducer stays pure and domain-ish: `custom` is a first-class preset id, `reset` preserves custom control values, and the opponent is retained across control changes.
- `NamedClockPresetId` vs `ClockPresetId` typing prevents `setPreset("custom")` at compile time.
- Strings go through `@lcc/i18n`, with no server or contracts change and the feature kept client-only as scoped. The spec, scope, CHANGELOG and 0034 follow-up are updated consistently.

## Test coverage

Clock suite: 4 files, 25 tests passing; `tsc --noEmit` passes for `@lcc/web`. New logic covered: clamp helpers and label formatting (`presets.test.ts`), the reducer's custom apply, reject and reset-keeps-custom paths, and the storage round-trip for custom. Uncovered: the `ClockScreen` apply and confirm flow, the reducer's blocked-while-running behavior for custom, and malformed stored control on load (see the Minor finding on test gaps).
