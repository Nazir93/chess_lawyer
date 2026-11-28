# Stage 2: после акта MVP

После пилота и акта. Референсы 39–42 и Deferred из `docs/scope/index.md`. GA, Tracer Bullet.

### 35. Live «Сейчас» и face-to-face часы · done

Empty «Сейчас» на Home + face-to-face часы (клиент только, без API партии). Тренажёры out of slice. Spec: [0034](../specs/0034-live-now-clocks/index.md).
**Done when:** член открывает часы с Home и ведёт партию face-to-face на одном телефоне; empty «Сейчас» объясняет placeholder; 4 вкладки MVP целы; AC-1…AC-7 спеки 0034 зелёные.

- [x] Design it (spec): `/architect Live Сейчас и face-to-face часы`
- [x] Build it: `/develop Live Сейчас и face-to-face часы` · code: `apps/web/src/features/clock/`
  - [x] Domain clockMachine + Vitest (AC-5, AC-7)
  - [x] ClockScreen + Home session ownership + platform hooks (AC-2…AC-5)
  - [x] Home Now section + CTAs (AC-1)
  - [x] OpponentPicker + presets confirm (AC-4, AC-6)
  - [x] sessionStorage + a11y + typecheck/depcruise (AC-7)
- [x] Verify it: `/check verify Live Сейчас и face-to-face часы`
- [x] Test it: `/test Live Сейчас и face-to-face часы`
- [x] Review it (fresh model): `/check review Live Сейчас и face-to-face часы` · [findings](../reviews/2026-11-29-feat-live-now-clocks.md) majors fixed
- [x] Document it: `/document Live Сейчас и face-to-face часы` · CHANGELOG

### 36. Тренажёры / спринт (рефы 40–41) · planned · from spec 0034

Отдельный Stage 2 после часов. Контент задач / движок вне текущего среза.
**Done when:** спека и продукт решат формат; не блокирует фичу 35.

- [ ] Design it (spec): `/architect тренажёры спринт`

### 37. MVP UI polish по рефам (S06 / S08–S09 / S12 / S13) · done

Визуальное выравнивание с рефами 04–06, 10, 12, 31–38 через `@lcc/ui`. Spec: [0035](../specs/0035-mvp-ui-polish/index.md).
**Done when:** Home / Events / Rating / профиль используют EventCard / StandingsRow / RatingRow+avatar / GameRow; без новых API; AC-1…AC-6.

- [x] Design it (spec): `/architect MVP UI polish рефы S06 S09 S12 S13`
- [x] Build it: `/develop MVP UI polish` · code: `apps/web` + `packages/ui`
  - [x] RatingRow avatar + delta tone (AC-4, AC-6)
  - [x] Home EventCard (AC-1)
  - [x] Events list + standings (AC-2, AC-3)
  - [x] Rating + GameRow (AC-4, AC-5)
  - [x] typecheck/depcruise (AC-6)
- [x] Verify it: `/check verify MVP UI polish` _(Home EventCard; Events cards; S09 medals)_
- [x] Test it: `/test MVP UI polish` · ratingDeltaTone + gameScoreLabel
- [x] Review it (fresh model): `/check review MVP UI polish` · [findings](../reviews/2026-11-29-feat-mvp-ui-polish.md) majors fixed
- [x] Document it: `/document MVP UI polish` · CHANGELOG
