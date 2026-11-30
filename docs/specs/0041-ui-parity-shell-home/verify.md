# Verify: UI parity shell + home · spec 0041

## UI / manual

- [x] Member app `data-theme="dark"` (Emerald `#142b25`) → AC-1
- [x] Four root tabs use `TabBar` icons (Home / Calendar / Trophy / User), active Champagne; no `.bottom-nav` → AC-2
- [x] Nested screens use `AppHeader` with Back + title + bell/unread: clock, my events, event detail; inbox has Back + title (already the inbox) → AC-3
- [x] Home: upcoming `EventCard` with «Записаться»; recent medals; no push/prefs block on Home → AC-4
- [x] Home: «Сейчас» card with clock / events CTAs; not a fifth tab → AC-5
- [x] Montserrat as `--lcc-font-ui`; strings via `@lcc/i18n` → AC-6

## Commands

- [x] `pnpm --filter @lcc/web exec tsc --noEmit` → clean → AC-6
- [x] `pnpm depcruise` → clean → AC-6

## Evidence (2026-11-30)

| Check | Evidence                                                                                                         |
| ----- | ---------------------------------------------------------------------------------------------------------------- |
| AC-1  | CDP: `data-theme=dark`, `--lcc-bg=#142b25` on `http://127.0.0.1:5173/?verify=0041`                               |
| AC-2  | CDP: `.lcc-tab-bar` with 4 tabs; `.bottom-nav` absent                                                            |
| AC-3  | Clock header title «Часы», bell+badge 2; My events «Мои мероприятия» bell+badge; detail «Мероприятие» bell+badge |
| AC-4  | Home body: ПРЕДСТОЯЩИЕ + EventCard «Записаться», medals 🥇/🥈, `pushOnHome=false`                                |
| AC-5  | Section «Сейчас» + «Открыть часы» / «К мероприятиям»; tabs still 4                                               |
| AC-6  | `--lcc-font-ui: "Montserrat", system-ui, sans-serif`; tsc + depcruise green                                      |

## Acceptance-criteria coverage

AC-1…AC-6 met.
