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
