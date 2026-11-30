# 0042. Profile theme toggle (Q25 light)

**Date**: 2026-11-30
**Status**: In Progress

## Summary

Member app stays dark Emerald by default (Q25). This slice adds a light theme switch on the profile screen. The choice lives in localStorage on the device, drives `data-theme`, and refreshes Telegram chrome colors from tokens. No server field, no admin or public site change.

## Requirements

**User stories**:

- As a member, I can turn on the light Ivory theme from my profile so reading in bright light is easier.
- As a member, my choice survives a reload of the Mini App or PWA on this device.
- As a member, if I never touched the switch, the app stays dark.

**Acceptance criteria**:

- **AC-1**: With no stored preference, member app uses `data-theme="dark"` (same as 0041 / Q25).
- **AC-2**: Profile root shows a switch labeled via i18n (light theme on / off), placed **above** the sign out button (after the settings menu block). Toggling calls `setTheme("light"|"dark")`, which writes `localStorage` key `lcc.theme` and updates `data-theme` in the same turn.
- **AC-3**: On load, resolve theme synchronously: read `lcc.theme` when it is `light` or `dark`; any other, missing, or **read error** falls back to `dark`. Apply `data-theme` via `applyThemeRoot` **before paint** (sync on module/hook init, not only inside `useEffect`), so a light OS preference cannot flash AC-1. Telegram `colorScheme` and system `prefers-color-scheme` do not override the stored or default choice.
- **AC-4**: After a theme change (and on Mini App mount), Telegram chrome (`setHeaderColor` / `setBackgroundColor` / bottom bar) uses the resolved `--lcc-bg` for the active theme. Each chrome call is **best effort** (try/catch per method); one failure must not block the others.
- **AC-5**: Admin app and public site theme behavior unchanged. No new `/v1` paths, no settings DB column. Strings only in `@lcc/i18n`. Typecheck + theme tests (default dark, persist light, invalid + **storage read/write failure**) green.
- **AC-6**: `usePlatformTheme()` returns `{ theme, setTheme }`. `App` passes `theme` into `ThemeRoot` and passes `theme` + `setTheme` into the profile surface as props (no ambient theme context required for this slice).

## Decision

**Chosen option**: Client only preference in `localStorage`, profile switch, member choice owns `data-theme`, default dark.

**Implementation skills**: `telegram-miniapps`, `develop` UI guide

## Feature design

### Scope boundaries

| In                                             | Out                                              |
| ---------------------------------------------- | ------------------------------------------------ |
| Profile switch + `usePlatformTheme` read/write | Server `theme` on settings / sync across devices |
| `lcc.theme` localStorage                       | Third «system» mode following Telegram / OS      |
| Chrome sync from `--lcc-bg`                    | Admin / site theme                               |
| i18n labels                                    | Density toggle, custom palettes                  |

### UX surface

1. Profile root (mode home): `SettingsSwitchRow` **above sign out**, after the settings menu block. Label «Светлая тема» (checked = light).
2. Flip → `setTheme` → persist (best effort) → `ThemeRoot` receives new mode → tokens + chrome update without reload.
3. Nested profile modes (edit, privacy, notifications) do not need a second switch.

### Theme API (wiring)

```ts
type PlatformTheme = {
  theme: ThemeMode; // "light" | "dark"
  setTheme: (next: ThemeMode) => void;
};

function usePlatformTheme(): PlatformTheme;
```

- `App`: `const { theme, setTheme } = usePlatformTheme();` → `<ThemeRoot theme={theme}>` and thread `theme` / `setTheme` to `ProfileScreen` (through the existing Home → Profile props path).
- `setTheme(next)`: update React state; try `localStorage.setItem("lcc.theme", next)` and ignore write errors while keeping the in memory theme; call chrome sync after tokens apply.
- Initial state: sync helper `readStoredTheme(): ThemeMode` (try getItem; validate; on throw or bad value → `"dark"`), then `applyThemeRoot(initial)` once before first paint if `document.documentElement.dataset.theme` is not already that value.

### Data model sketch

No DB. Client key:

| Key                         | Values                | Required | Notes                             |
| --------------------------- | --------------------- | -------- | --------------------------------- |
| `localStorage["lcc.theme"]` | `"light"` \| `"dark"` | no       | Absent or invalid → treat as dark |

### API surface

None. No OpenAPI change.

### Value sourcing

| Action                    | Value produced / displayed | Source                                                                                                                     |
| ------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Initial theme             | `ThemeMode`                | `readStoredTheme()` → `localStorage lcc.theme` if `light`\|`dark`; else `"dark"` (0041 / Q25); on storage throw → `"dark"` |
| Pre paint `data-theme`    | attribute on `<html>`      | sync `applyThemeRoot(readStoredTheme())` from `usePlatformTheme` init (before effect only path)                            |
| Switch checked            | boolean                    | prop `theme === "light"` from `App`                                                                                        |
| Toggle on / off           | next mode                  | `setTheme` prop; state source of truth for session                                                                         |
| Persist                   | `lcc.theme` string         | `localStorage.setItem` inside `setTheme`; on write throw keep memory theme                                                 |
| `data-theme` after toggle | attribute                  | `ThemeRoot` / `applyThemeRoot(theme)` from `App` theme state                                                               |
| Telegram chrome colors    | header / bg / bottom       | `readResolvedBg()` from CSS `--lcc-bg` after theme apply; each API call isolated try/catch                                 |
| Switch label              | string                     | `@lcc/i18n` `profile.themeLight`                                                                                           |
| Switch placement          | DOM order                  | above sign out, after profile menu (this spec)                                                                             |

### Key invariants

- Default without preference is always dark.
- Only `"light"` and `"dark"` are accepted from storage.
- Member stored choice wins over Telegram and system scheme for `data-theme`.

### Security model

- Preference is device local, not PII, not shared via API.
- No RBAC change; any signed in member may toggle on their client.

### Configuration required

None.

### Critical test scenarios

- Fresh device / cleared storage → theme dark → **AC-1**
- Toggle to light → `lcc.theme=light`, `data-theme=light`, switch above sign out checked → **AC-2**, **AC-3**
- Reload with `lcc.theme=light` → stays light → **AC-3**
- Corrupt value `lcc.theme=nope` → dark → **AC-3**
- Storage getItem throws → dark; setItem throws after toggle → in memory light, no throw → **AC-3**, **AC-5**
- Mini App: after toggle, chrome helpers called with new bg; one stubbed throw still allows others → **AC-4**
- Hook returns `{ theme, setTheme }`; App wiring shape covered by typecheck → **AC-6**
- Admin/site packages untouched in diff → **AC-5**

### Failure and edge cases

- `localStorage` **read** throws: treat as no preference → `"dark"`; do not crash.
- `localStorage` **write** throws: keep the selected theme in React state for the session; next cold start without a stored value → dark again.
- Telegram chrome method throws: log optional debug only; continue remaining chrome calls.
- First paint: must not rely on CSS `:root:not([data-theme])` system fallback for the member app once JS runs; sync apply closes the light OS flash.

## Migration plan

**Strategy**: no migration needed

**Phases**:

1. Ship client toggle; existing users without the key stay dark.

**Rollback**: revert the web change; delete `lcc.theme` optional.

**Risks**: brief FOUC if storage read is late (mitigate by reading storage synchronously in the hook initial state).

## Build plan

Tracer Bullet: preference seam end to end, then profile switch, then tests.

1. [x] `readStoredTheme` + `usePlatformTheme` → `{ theme, setTheme }`; sync `applyThemeRoot` before paint; resilient storage; chrome best effort → **AC-1**, **AC-3**, **AC-4**, **AC-6**
2. [x] Thread props App → Profile; switch above sign out + i18n `profile.themeLight` → **AC-2**, **AC-6**
3. [x] Tests (default, persist, invalid, storage throw) + typecheck; no server/contracts → **AC-5**

## Consequences

**Positive**: Q25 follow up closed; light tokens finally reachable; no API risk.

**Negative / tradeoffs**: Theme can differ between Mini App and PWA on two devices until a later server field (feature follow up).

**Neutral**: Reuses idle `platform/pwa/theme.ts` only if needed for nothing in this slice (system follow remains unused).

## Follow-up

- [ ] Optional server `theme` on settings for cross device sync
- [ ] Optional third «as system / Telegram» mode if product asks

## Rationale

See [rationale.md](./rationale.md).
