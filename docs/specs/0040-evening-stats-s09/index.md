# 0040. Статистика вечера на S09 (реф 08)

**Date**: 2026-11-30
**Status**: Accepted

## Summary

На завершённом турнире показываем сетку метрик 2×2 (сыграли, впервые, партий, белые:чёрные) из рефа 08. Гистограмма и scatter силы остаются вне среза. Данные считает `tournaments` и отдаёт вместе со standings.

## Requirements

**User stories**:

- Как член, на S09 после публикации результатов я вижу краткую статистику вечера без открытия админки.
- Как член, я не жду гистограмму и scatter: они появятся позже.

**Acceptance criteria**:

- **AC-1**: `GET /v1/events/:id/standings` содержит `eveningStats: { played, firstTimers, games, whitePoints, blackPoints }` когда standings опубликованы; иначе поле null не требуется (эндпоинт и так 404 до publish).
- **AC-2**: `played` = число строк standings; `games` = число партий без `bye`; `whitePoints` / `blackPoints` из результатов (победа 1, ничья ½, форфейт как обычный результат цвета); `firstTimers` = члены этого турнира без партий в других опубликованных турнирах клуба.
- **AC-3**: Web S09: секция «Статистика вечера» с `MetricTiles` 2×2 при наличии `eveningStats`; строки i18n; typecheck/tests green.
- **AC-4**: Гистограмма состава и scatter силы не строятся.

## Decision

**Chosen option**: Enrich standings response in `tournaments` (owner of games). UI uses existing `MetricTiles`.

**Assumed**: First-timer = no non-bye games in _other_ published|corrected tournaments (exclude current id; later tournaments still count as «other»). Not «в жизни впервые». Histogram/scatter out.

**Implementation skills**: `nestjs-feature` · `tdd`

## Feature design

### API

| Endpoint                       | Change           |
| ------------------------------ | ---------------- |
| `GET /v1/events/:id/standings` | + `eveningStats` |

### Critical test scenarios

| Scenario               | Expected                     | AC   |
| ---------------------- | ---------------------------- | ---- |
| Two games 1-0 and draw | white 1.5 black 0.5, games 2 | AC-2 |
| Bye ignored            | games count excludes bye     | AC-2 |
| Web completed + stats  | MetricTiles visible          | AC-3 |

## Build plan

1. [x] Domain `computeEveningStats` + tests → **AC-2**
2. [x] Contracts + getStandings enrich + firstTimers store → **AC-1**, **AC-2**
3. [x] Web S09 MetricTiles + i18n → **AC-3**
4. [x] typecheck/depcruise → **AC-3**

## Consequences

**Positive**: Реф 08 базовый блок без VPS и без новых модулей.

**Negative / tradeoffs**: First-timer proxy грубый; нет гистограммы.

## Follow-up

- [x] Гистограмма состава по рейтингу → feature **62** / spec [0061](../0061-evening-analytics-charts/index.md)
- [x] Scatter «сила vs рейтинг» → feature **62** / spec [0061](../0061-evening-analytics-charts/index.md)
- [ ] Сводка ходов/флагов после интеграции часов

## Rationale

See [rationale.md](./rationale.md).
