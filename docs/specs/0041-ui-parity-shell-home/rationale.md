# Rationale: 0041 UI parity shell + home

## Context

Фичи 37 / 38 уже подключили EventCard и медиа, но экраны всё ещё читаются как формы: `.bottom-nav` текстом, Ivory light, prefs на главной, нет AppHeader/TabBar. Заказчик сравнил с `docs/design/references/` и ТЗ: палитра понятна, композиция и функциональная подача нет.

## Options considered

1. **Только CSS токены** — мало: иерархия и shell не появятся.
2. **Полный редизайн всех экранов одним PR** — риск и долгий цикл без промежуточной приёмки.
3. **Shell + Home сначала, остальные экраны после скриншот-приёмки** (выбрано) — совпадает с решением заказчика 2026-11-30.

## Rationale

Тёмная тема по умолчанию даёт ощущение референса при нашей Emerald/Champagne палитре. Четыре вкладки сохраняют ТЗ. «Сейчас» остаётся карточкой (0034). Prefs/push убираем с Home, чтобы лента читалась как у рефа 04/05.

## References

- `docs/design/references/04-home-upcoming-events.jpg`
- `docs/design/references/05-home-recent-results.jpg`
- `docs/design/references/12-tournament-footer-upcoming-cta.jpg`
- `docs/design/screen-map.md` S06
- Specs 0003, 0034, 0035, 0036
