# 0063. Clock · custom time control

**Date**: 2026-12-10
**Status**: Accepted

## Summary

Face-to-face clocks keep the five presets and add a client-only custom Fischer control: base minutes and increment seconds. Bounds Assumed. No API. Closes the optional editor follow-up from [0034](../0034-live-now-clocks/index.md).

## Requirements

**User stories**:

- As a member on face-to-face clocks, I can set a custom base + increment when presets are not enough.
- As a member, my custom control survives pause / leave via the same sessionStorage session as presets.

**Acceptance criteria**:

- **AC-1**: Settings sheet offers custom base minutes and increment seconds; Apply sets idle clocks to that control and marks preset `custom`.
- **AC-2**: Assumed clamps: base 1–180 minutes, increment 0–60 seconds; invalid input rejected without changing state. Unit tested.
- **AC-3**: `setCustomControl` / reset / persist / reload work for `custom` the same way as presets (no running apply without confirm path already used for presets).
- **AC-4**: Label shows `N'+M"` for custom. i18n RU. No Nest / contracts change. typecheck / depcruise green.

## Decision

**Chosen option**: Extend clock machine with `custom` preset id + `setCustomControl` event; UI fields in existing settings sheet.

**Assumed**: Bounds 1–180 / 0–60; no hour-long blitz UX beyond display already supported by `formatClockMs`.

**Implementation skills**: `tdd` · `telegram-miniapps`

## Feature design

### Scope boundaries

| In                         | Out                    |
| -------------------------- | ---------------------- |
| Custom base + increment UI | Server clock routes    |
| Session persist            | Saving club-wide prefs |

## Build plan

1. Spec + scope 64.
2. Clamp helpers + machine + storage + tests → **AC-2, AC-3**.
3. ClockScreen + i18n → **AC-1, AC-4**.

## Consequences

**Positive**: Closes 0034 follow-up without product decision debt.

**Negative**: Custom values are device-session only.

## Follow-up

- [ ] Persist finished games as casual free games (0034)
- [ ] Live pairing on «Сейчас»

## Rationale

See [rationale.md](./rationale.md).
