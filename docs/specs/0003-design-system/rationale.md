# 0003 Rationale: Дизайн система Modern Heritage

## Context

Клуб закрытый, тон Private Members Club. ТЗ §10 задаёт Modern Heritage (Emerald, Champagne, Ivory, Graphite), светлую и тёмную темы, a11y AA, нижнюю навигацию и системные состояния. Референсы VibeChess дают композицию экранов, но чужой бренд и лица копировать нельзя. Отдельной Figma к старту нет (Q18). Без общей системы каждый срез начнёт свой CSS, и визуал разъедется до сдачи.

Уже решено в 0001: Tailwind v4, Radix, пакет `packages/ui`, строки в `packages/i18n`. В репозитории только заглушка `tokens.css` с четырьмя цветами. Заказчик дал бренд карту (название, корона, Emerald/Champagne, слоган) как ориентир, не финальный UI kit. Нужно зафиксировать канон токенов и библиотеку компонентов до среза 1.

## Options considered

### Option 1: Токены + полный `@lcc/ui` + design.md + DEV gallery

Строим документ, CSS переменные, локальные шрифты, Radix примитивы и компоненты из screen-map, скелетоны и S16 состояния, витрину в DEV route.

**Pros**:

- Закрывает Done when фичи 4 и Q18/Q23/Q25
- Один пакет для web и admin
- Verify видит живую витрину без Storybook

**Cons**:

- Большой объём UI до auth
- Gallery слабее Storybook для внешнего дизайнера

### Option 2: Только токены и 5–6 примитивов

Цвета, шрифты, Button/Input/Badge; клубные карточки в фичах экранов.

**Pros**:

- Быстрее стартовать срез 1

**Cons**:

- Дубли EventCard/RatingRow по фичам
- Скелетоны и S16 опять откладываются

### Option 3: Storybook + два пакета (ui и ui-admin)

Отдельная витрина и отдельный admin kit.

**Pros**:

- Удобный дизайн ревью

**Cons**:

- Лишняя инфраструктура на фундаменте
- Риск двух визуальных языков

## Rationale

Выбрана Option 1. Фича 4 в scope уже требует библиотеку из screen-map, обе темы, скелетоны и S16. Стек 0001 уже указал один `packages/ui`. Бренд карта усиливает тёмную Emerald/Champagne историю; светлая Ivory остаётся первой для дневного PWA, тёмная строится на Emerald/Graphite (Q25), не на чёрном с жёлтым референса. Source Sans 3 / Source Serif 4 закрывают Q18 без платной антиквы. Скелетоны first class, потому что без них каждый список снова изобретёт loading. Storybook отвергнут: DEV gallery достаточно для verify и дешевле в поддержке. Админка denser через `data-density`, не второй пакет.

RECOMMEND closures recorded in the build spec: semantic AA hex table; ThemeRoot + `data-theme`; Lucide via wrapper; initials avatars; reduced motion disables shimmer; no new env vars; site may consume theme.css only.

Cross check (another model, 2026-11-26) found unnamed sources (on-primary, status map, `t()`/formatters, TimerBar props, theme on `<html>`, FOUC, Telegram chrome, Tailwind file location, fonts, compact scale, safe area, full S16, gallery path, view-models, WDL a11y, Dialog sheet, crown/TabBar). Recommended fixes applied to `index.md` and `verify.md` before Accept.

## References

**Project sources**:

- `docs/product/tz.md` §10 UX/UI
- `docs/design/screen-map.md` component library table
- `docs/design/references/README.md` and `findings.md`
- `docs/design/brand/lawyer-chess-club-card.jpg`
- `docs/specs/0001-stack-and-architecture/index.md` (UI and i18n layers)
- `docs/product/open-questions.md` Q18, Q23, Q25
- `packages/ui/src/tokens.css` (current stub)
