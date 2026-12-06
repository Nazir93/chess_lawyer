# Review, feat/profile-theme-toggle, 2026-11-30

**Reviewed by**: Claude Sonnet 5.5 (author on Cursor agent, model not stated)
**Scope**: 15 unique files across 2 commits (`4524c68`, `58aa616`), feature commits only (not branch vs main)
**Verdict**: Approve with nits

## Summary

Adds a device-local light/dark toggle for the member app. `usePlatformTheme()` now returns `{ theme, setTheme }`, reads `lcc.theme` synchronously, applies `data-theme` in the state initializer, and persists best effort. A `SettingsSwitchRow` sits on the profile root above sign out. Telegram chrome calls are isolated per method. The change matches spec 0042 closely, respects the project boundaries (Telegram code only in `platform/*`, strings in `@lcc/i18n`, no server or contracts change), and the web platform tests and typecheck pass locally (5 files, 18 tests). The gaps are small: AC-4 and AC-2 wiring are not exercised by a test, and the "before paint" guarantee only starts once the JS bundle runs.

## Minor

### 🟡 No test that a theme change re-tints Telegram chrome, `apps/web/src/platform/theme.ts:63`

**Problem**: AC-4 and the spec's critical scenario ("Mini App: after toggle, chrome helpers called with new bg") are covered only at the `applyTelegramChrome` unit level (`telegram/theme.test.ts`). Nothing tests that `usePlatformTheme` calls `syncTelegramChrome` on mount and again after `setTheme`. That includes the guard `isTelegramMiniApp()` and the `if (bg)` check, and the re-subscribe on `themeChanged`.
**Why it matters**: This is the branching logic that wires theme to chrome. A regression, for example moving `applyThemeRoot` after the sync so the old `--lcc-bg` is read, would pass every current test.
**Suggested fix**: Add a hook test that stubs `window.Telegram.WebApp` with `initData` and recording setters, and defines `--lcc-bg` per theme on the root (or stubs `getComputedStyle`). Assert one call set on mount and a second set with the new color after `setTheme("light")`.

### 🟡 Profile switch placement and wiring are untested, `apps/web/src/features/profile/ProfileScreen.tsx:495`

**Problem**: AC-2 (switch labeled via i18n, above sign out, checked reflects `theme === "light"`, toggle calls `setTheme`) has no component test. The only i18n test checks the string value. `ProfileScreen` has no existing tests, so the prop threading App → Bootstrap → Home → Profile rests on typecheck alone.
**Why it matters**: Placement and the `light ? "light" : "dark"` mapping are the user-visible behavior of the slice. The prop chain is also easy to break later, for example another `HomeScreen` call site that forgets the now-required props.
**Suggested fix**: Add a small render test for the profile root, or at least for the mapping, covering checked state, toggle callback arguments, and DOM order relative to the sign out button. Alternatively, record in `verify.md` that `/check verify` covers this manually.

### 🟡 Pre-bundle flash is not actually closed, `apps/web/src/platform/theme.ts:50-56`

**Problem**: AC-3 says `data-theme` is applied before paint "so a light OS preference cannot flash". The apply happens during first React render, after the JS bundle loads. `theme.css:126-129` still styles `:root:not([data-theme])` as light, with a dark `prefers-color-scheme` override. A user on a light OS who chose dark (or never chose) can see the light background from first HTML paint until the bundle runs. `apps/web/index.html` has no `data-theme` and no inline bootstrap.
**Why it matters**: The default must be dark (Q25), and the flash is most visible on slow Mini App cold starts. The spec's failure section scopes it to "once JS runs", so this is not a spec violation, but AC-3's wording overpromises.
**Suggested fix**: Either set `data-theme="dark"` statically on `<html>` in `apps/web/index.html`, or add a tiny inline script that reads `lcc.theme` with try/catch. Or soften the AC wording and note the residual flash as a known limitation.

## Nits

- ⚪ `apps/web/src/platform/theme.ts:50-56`, the `useState` initializer writes to the DOM during render. It is idempotent and the spec requests it, but a comment saying so would help, because it looks like a render-phase side effect. The "only if not already that value" guard from the spec is not implemented (harmless).
- ⚪ `apps/web/src/platform/theme.ts:59-64,66-67`, `applyThemeRoot` runs in the initializer, in `setTheme`, in this hook's effect, and again in `ThemeRoot`'s effect. That is four writers of one attribute. Also `applyThemeRoot(theme)` with the default density deletes `data-density`, so any future compact density set elsewhere would be reset. Consider dropping the redundant effect call, since `ThemeRoot` already applies on change.
- ⚪ `apps/web/src/platform/theme.ts:59`, `setTheme` is recreated every render and is not wrapped in `useCallback`. This is harmless today because nothing lists it as a dependency, but it is a trap for future consumers.
- ⚪ `apps/web/src/platform/theme.test.ts`, test roots created with `createRoot` are never unmounted (only `host.remove()`), so Probe trees and their effects and subscriptions leak across tests. Call `root.unmount()` in `afterEach`.
- ⚪ `apps/web/src/features/profile/ProfileScreen.tsx:495`, the switch row is outside any `home-card` section, unlike the other `SettingsSwitchRow` usages (inside cards). `.lcc-settings-row` has horizontal padding 0 and a transparent background, so it may sit flush to the screen edge. Check visually in `/check verify`.

## Strengths

- Storage failures are handled correctly on both sides: a read failure or a bad value falls back to dark, and a write failure keeps the in-memory theme. Only `"light"` and `"dark"` are accepted from storage.
- Layering is respected. Telegram access stays inside `platform/telegram`, the profile screen only receives props, and the label comes from `@lcc/i18n` with a parity test. There is no API or contract change.
- `applyTelegramChrome` now isolates each setter in try/catch, with a regression test where `setHeaderColor` throws and the other two still run.
- The hook tests cover the default, persistence across remount, an invalid value, and `getItem`/`setItem` throwing, each tied to an AC in the test name.

## Test coverage

`readStoredTheme` and `usePlatformTheme` are well covered (default, valid and invalid values, read throw, write throw, persist and remount, `data-theme` after toggle). `applyTelegramChrome` best-effort behavior is covered. Not covered:

- Hook-to-chrome integration, on mount and after toggle (AC-4).
- `ProfileScreen` switch rendering, order and callback (AC-2).
- The `themeChanged` re-sync path through the hook.

I ran the `apps/web` platform tests (18 pass) and `tsc --noEmit` for `@lcc/web` (clean).
