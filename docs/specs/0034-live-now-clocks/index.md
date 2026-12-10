# 0034. Live «Сейчас» empty и face to face часы

**Date**: 2026-11-29
**Status**: Accepted

## Summary

Член клуба на главной видит блок «Сейчас» с пустым состоянием (нет live стола в этом срезе) и открывает face to face шахматные часы на одном телефоне: два больших таймера, верхний перевёрнут, пауза, выбор контроля и соперника из каталога. Таймер только на клиенте; партии на сервер не пишутся; тренажёры и пятая вкладка вне среза. Modern Heritage, без бренда VibeChess.

## Requirements

**User stories**:

- Как активный член, я вижу на главной блок «Сейчас», который объясняет, что live стол появится позже, и предлагает открыть часы или календарь.
- Как активный член, я веду очную партию на одном телефоне с face to face часами (два поля, верх перевёрнут).
- Как активный член, я выбираю контроль времени и опционально соперника из каталога клуба, без записи партии в рейтинг.

**Acceptance criteria**:

- **AC-1**: На S06 (Home) у `base=member` с `membershipStatus=active` есть секция `now` (клиентский блок, без нового поля в `GET /v1/home`): empty state с заголовком и текстом в духе рефа 39 («ничего не идёт»; стол/цвет/соперник появятся когда будет live), CTA «Открыть часы» и CTA «К мероприятиям». Тренажёры / спринт / задачи **не** показываются. Suspended / не член секцию не видит (как остальной закрытый Home).
- **AC-2**: Экран часов открывается как вложенный full screen из Home (и при желании из того же CTA), **не** как пятая вкладка bottom nav. Четыре вкладки MVP (Главная / Мероприятия / Рейтинг / Профиль) не меняются. Back возвращает на Home.
- **AC-3**: UI часов по рефу 42: два больших таймера на весь экран; верхний визуально перевёрнут (CSS `rotate(180deg)` на верхней половине); центральная полоса: настройки контроля, пауза/продолжить, отображение текущего контроля (`M'+S"`); на стороне соперника кнопка «Выбор соперника» (или имя после выбора). Токены Modern Heritage (`packages/ui`), без логотипов/нейминга VibeChess / Code1.618.
- **AC-4**: Контроль времени: пресеты `1+0`, `3+2`, `5+3` (default), `10+0`, `15+10` (минуты + инкремент Фишера в секундах). Смена пресета только из `idle` или после Reset; во время `running`/`paused` настройки открывают confirm «сбросить партию?». Старт: первое нажатие на сторону, которая ходит, запускает её таймер (или явная кнопка старта в settings sheet — одна модель, зафиксирована в Feature design: tap по стороне в idle стартует **эту** сторону).
- **AC-5**: Поведение часов (чистый reducer `(state, event, nowMs) → state`, test first): в `running` tap по **активной** стороне (после debounce 150 ms / только `pointerdown`) снимает ход: commit elapsed в `remainingMs`, +increment к ушедшей стороне если increment>0 и это не первый старт из `idle`, затем `active=other` и новый `startedAtPerf`. Tap по неактивной игнорируется. Первый tap в `idle` по стороне A → `running(A)` **без** increment. Пауза: только из `running`; commit elapsed, `startedAtPerf=null`. Resume: новый anchor, тот же active. Флаг только из `running` (remaining активной ≤0 после commit/tick) → `finished`. Reset из `running`/`paused` с confirm; из `finished` без confirm → `idle`, полный контроль, opponent сохраняется. Тик UI: rAF или ≤100 ms interval; remaining **всегда** `remainingMs[active] - (now - startedAtPerf)` пока running (так фон/throttle не «замораживают» время); на `visibilitychange` сразу пересчёт и возможный flag. Back (UI «Назад», Telegram BackButton, тот же handler): если `running` → pause commit, затем leave; session **не** сбрасывается. Пока `running`: platform `disableVerticalSwipes` + closing confirmation (Mini App), снять при leave/pause/finished.
- **AC-6**: Выбор соперника: `features/clock/OpponentPicker` вызывает `listCatalogMembers` / `fileUrl` из catalog API (не копировать fetch). Режим pick: `onSelect({ userId, displayName, avatarUrl })`. Текущий userId из `/v1/me` (или session bootstrap) **скрыт** из списка (не disabled). Члены с `showInCatalog=false` не приходят из API — free text имени нет. Без соперника партия идёт с i18n `clock.opponentPlaceholder`. Никакой `POST` партии / рейтинга / аудита.
- **AC-7**: Доступ: только сессия app + active membership (как Home). Нет новых Nest модулей, таблиц, env, OpenAPI путей для часов. Строки только в `packages/i18n` (ns `now`, `clock`). `pnpm typecheck`, lint, depcruise green. Domain unit тесты на переходы AC-5 (не меньше: start, switch+increment, pause/resume, flag, reset, ignore tap inactive).

## Decision

**Chosen option**: Client only face to face clock feature in `apps/web` (`features/clock` + Home `now` section); reuse catalog list for opponent pick; no server game log; keep 4 tab nav; trainers out of slice.

**Implementation skills**: `tdd` · `telegram-miniapps`

## Feature design

### Scope boundaries

| In                                        | Out                                       |
| ----------------------------------------- | ----------------------------------------- |
| Home empty «Сейчас» + CTA часов           | Live стол / цвет / пара с сервера         |
| Full screen face to face clock            | 5th bottom tab «Сейчас» / «Часы»          |
| Presets + Fischer increment               | Custom arbitrary mm:ss editor (follow up) |
| Opponent pick from catalog (display only) | Trainers, sprint, puzzles (рефы 40–41)    |
| Client domain clock state machine         | Online play, engine, anti cheat           |
|                                           | Writing results / flags into rating       |
|                                           | Admin surface                             |

### Data model sketch

No new DB tables. Client only. **Owner of session state: `HomeScreen`** (or a tiny module store mounted for the member shell), not unmounted with `ClockScreen`, so Back → reopen resumes paused.

```
ClockSession
  presetId: "1+0" | "3+2" | "5+3" | "10+0" | "15+10"
  control: { baseMs: number, incrementMs: number }
  status: idle | running | paused | finished
  activeSide: top | bottom | null
  remainingMs: { top: number, bottom: number }  // committed; live display subtracts elapsed when running
  flaggedSide: top | bottom | null
  opponent: { userId: string, displayName: string, avatarUrl: string | null } | null
  startedAtPerf: number | null  // performance.now() when running; null when not
```

**Sides:** bottom = device owner (upright); top = opponent (whole top half including label rotated 180deg).

**sessionStorage** key `lcc.clock.v1`: persist `presetId`, `control`, `status`, `activeSide`, `remainingMs` (committed), `flaggedSide`, `opponent` (displayName allowed here; not in SW cache). On load: if stored `running` → restore as `paused` with same remaining/active; if `finished` → do not restore (fresh idle); if `paused`/`idle` → restore as stored. Never persist `startedAtPerf`.

### State transitions

```
idle --(tap side A)--> running(active=A, no increment)
running --(tap active, debounced)--> running(active=other, +increment to previous if increment>0)
running --(pause)--> paused  // commit elapsed first
paused --(resume)--> running(same active, new startedAtPerf)
running --(remaining active ≤ 0)--> finished(flagged=active)  // NOT from paused
running|paused --(reset + confirm)--> idle (full control, keep opponent)
finished --(reset, no confirm)--> idle
```

Pause control: hidden/disabled in `idle` and `finished`; in `paused` shows resume.

### API surface

| Endpoint              | Method | Key inputs       | Key outputs | Auth       | Key errors       |
| --------------------- | ------ | ---------------- | ----------- | ---------- | ---------------- |
| _(none new)_          |        |                  |             |            |                  |
| `/v1/catalog/members` | GET    | q, cursor, limit | list items  | app member | 401/403 existing |

Clock has **no** write API. Home still uses existing `GET /v1/home`.

### Auth model

- UI gated by existing Home gate (active member).
- Catalog pick uses existing catalog policies (members see catalog per 0021).
- Suspended: cannot open Home clock path (Bootstrap / Home already blocks).

### Value sourcing

| Value                   | Source                                                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty «Сейчас» copy     | i18n `now.*` (реф 39, adapted: «мероприятия»; no trainers)                                                                                                    |
| Now block position      | Home: after greeting, **before** `nextEvent`                                                                                                                  |
| CTA «К мероприятиям»    | `HomeScreen` → screen/tab `events` (same as bottom nav Events)                                                                                                |
| CTA «Открыть часы»      | `HomeScreen` → screen `clock` (session state already in parent)                                                                                               |
| Timer digits            | live remaining (committed − elapsed); **ceil to whole seconds** so full base shows `5:00` at start; if remaining &lt; 10s show tenths `9.1`; if ≥1h `h:mm:ss` |
| Control label           | `presets.ts` `label` field (e.g. `5'+3"`), not i18n                                                                                                           |
| Opponent name/avatar    | picker `onSelect`; avatar URL via catalog `fileUrl`; else `clock.opponentPlaceholder`                                                                         |
| Self id to hide         | `/v1/me` `userId` (existing bootstrap/me client)                                                                                                              |
| Flag / finished copy    | i18n `clock.flaggedTop` / `clock.flaggedBottom`                                                                                                               |
| Preset list             | `features/clock/presets.ts` (`id`, `baseMs`, `incrementMs`, `label`)                                                                                          |
| Tick / flag             | pure reducer + `nowMs` from `performance.now()`                                                                                                               |
| Haptic on switch / flag | `src/platform` Telegram `HapticFeedback` (no op in PWA if missing)                                                                                            |
| Wake lock               | `navigator.wakeLock.request('screen')` while `running`; silent fail if unsupported                                                                            |
| Membership gate         | existing session + `/v1/me` membershipStatus                                                                                                                  |

### Failure & edge cases

- Rapid taps: ignore taps within 150 ms of last accepted side tap; only `pointerdown` counts (not click doubling).
- Background: time from anchor math; `visibilitychange` forces sync + possible flag.
- Back: always pause if running, keep session in parent, show ClockScreen again → paused. No discard confirm on Back.
- Catalog offline / 403 mid pick: ErrorState in sheet only; open clock session unaffected. Suspended mid game: local clock continues; new catalog search may 403.
- Accessibility: tap targets ≥44px; `aria-live` polite on switch and flag; top half rotated for opponent eyes.

### UX surface

1. **Home · Now section**: after greeting, before nextEvent; EmptyState; title/body; CTAs «Открыть часы» / «К мероприятиям».
2. **Clock screen**: no bottom nav; safe area; top=opponent rotated; center gear / pause / label; bottom=owner; settings sheet presets; opponent sheet = OpponentPicker.
3. **Visual**: theme tokens; active side slightly brighter; no VibeChess / Code1.618 marks.

### Observability

- No server metrics. Optional client `console` debug only in local. No PII in logs (opponent id only if we add analytics later — out of slice).

### Configuration & secrets

- None.

### Critical test scenarios

| Scenario                                                                   | Expected                             | AC         |
| -------------------------------------------------------------------------- | ------------------------------------ | ---------- |
| Home active member                                                         | Now empty + two CTAs, no trainers    | AC-1       |
| Open clock / back                                                          | Full screen, 4 tabs unchanged        | AC-2       |
| Default preset 5+3, both show 5:00                                         | Labels match                         | AC-3, AC-4 |
| Tap bottom in idle → bottom runs; tap bottom → top runs with +3s on bottom | Domain                               | AC-5       |
| Pause / resume                                                             | Active unchanged                     | AC-5       |
| Run to 0                                                                   | finished + flagged                   | AC-5       |
| Pick opponent from catalog                                                 | Name on top button                   | AC-6       |
| No new OpenAPI paths                                                       | contracts diff clean of clock routes | AC-7       |

## Build plan

Tracer Bullet: thin end to end UI + domain first, then thicken presets/picker/persistence.

1. [x] Domain `clockMachine` pure `(state, event, nowMs)` + Vitest (start no incr, switch+incr, pause commit/resume anchor, flag only running, reset, debounce, ignore inactive) → **AC-5**, **AC-7**
2. [x] i18n `now`/`clock`; presets; formatTime ceil/tenths; ClockScreen + session owned by HomeScreen; platform back/swipe/wakeLock/haptic hooks → **AC-2**, **AC-3**, **AC-4**, **AC-5**
3. [x] Home Now section (after greeting, before nextEvent) + CTAs → **AC-1**
4. [x] OpponentPicker (catalog API, hide self) + preset change confirm mid game → **AC-4**, **AC-6**
5. [x] sessionStorage restore rules; a11y; typecheck/lint/depcruise → **AC-7**

## Consequences

**Positive**: Ships the field validated clock UX from реф 42 without waiting for live pairing backend; keeps MVP nav and server surface stable; rating stays authoritative only via tournaments module.

**Negative / tradeoffs**: Empty «Сейчас» is honest placeholder until a future live feature; no game history from clocks; five tab VibeChess IA not copied (entry via Home).

**Migration**: None.

## Follow-up

- [ ] Live pairing / table / color on «Сейчас» when product defines in venue flow (new feature from spec 0034)
- [ ] Trainers / sprint (рефы 40–41) as separate Stage 2 feature
- [x] Optional custom control editor beyond presets → feature **64** / [0063](../0063-clock-custom-control/index.md)
- [ ] Persist finished games as casual free games into tournaments only if product asks (links 0025 free games)

## Rationale

See [rationale.md](./rationale.md).
