# 0026. LCC Rating (A09)

**Date**: 2026-11-28
**Status**: Accepted

## Summary

Внутренний LCC Rating считается модулем `rating` после публикации турнира. Формула Elo из Q04, стартовый рейтинг 1200, протокол в `rating_ledger`. Коррекция результата пересчитывает с затронутого турнира. Нигде нет названия «официальный ФШР/FIDE».

## Requirements

**User stories**:

- Как администратор, я вижу протокол изменений рейтинга и могу пересчитать после коррекции результатов.
- Как система, я после `tournament.published` обновляю рейтинги участников рейтинговых партий.
- Как разработчик, я проверяю расчёт пятью утверждёнными примерами до UI.

**Acceptance criteria**:

- **AC-1**: Формула Q04 в `domain/elo.ts`: `E = 1 / (1 + 10^((Rb − Ra) / 400))`, `Δ = K × (S − E)`; K = 40 при `ratedGamesCount < 20`, иначе 20; S ∈ {1, 0.5, 0}; forfeit/bye не участвуют. Дельты партии суммируются по игроку в рамках турнира (рейтинги на старте турнира), затем `Δ` округляется до целого (`Math.round`). `formulaVersion = "lcc-elo-v1"`.
- **AC-2**: Пять проверочных примеров из спеки проходят unit tests до последнего целого (см. ниже).
- **AC-3**: На `tournament.published` / `tournament.corrected` worker пишет `rating_ledger` (один `calculationRunId` на прогон турнира) и обновляет `member_ratings`. Коррекция: откат предыдущего прогона этого турнира и пересчёт; затем повторный прогон более поздних опубликованных турниров по времени публикации.
- **AC-4**: При выдаче членства создаётся `member_ratings` со 1200 и `rated_games_count = 0` (если строки ещё нет).
- **AC-5**: Admin A09: `GET /v1/admin/rating/ledger?memberId=` и `POST /v1/admin/rating/recalculate` `{ tournamentId }` (admin+); audit на пересчёт. typecheck/depcruise green. UI таблицы рейтинга (S12) — фича 23.

### Approved examples (AC-2)

1. Equal 1200, white wins, both K=40 → Δ +20 / −20 → 1220 / 1180.
2. 1400 vs 1200 draw, both K=20 → Δ −5 / +5 → 1395 / 1205.
3. 1600 vs 1200, higher wins, both K=20 → Δ +2 / −2 → 1602 / 1198.
4. Batch: A,B,C all 1200 K=40; A beats B, A draws C (start ratings) → A +20, B −20, C 0 → 1220 / 1180 / 1200.
5. Asymmetric K: both 1300; A has 5 rated games (K=40), B has 25 (K=20); A wins → A +20, B −10 → 1320 / 1290.

## Decision

**Chosen option**: Pure Elo in `rating` domain; batch per tournament from pre-event ratings; outbox consumer; ledger is append-only per run (correction opens a new run after reversing the previous run for that tournament).

**Assumed**: Within one tournament games are independent given start ratings (not sequential mid-event updates). Provisional «новичок» flag (<10 rated games) is exposed as `provisional: boolean` on rating DTO for feature 23.

**Implementation skills**: `tdd` · `nestjs-feature` · `domain-modeling`

## Build plan

1. [x] Elo domain + 5 example tests → **AC-1**, **AC-2**
2. [x] Store + recalculate service + outbox + seed on grant → **AC-3**, **AC-4**
3. [x] Admin A09 HTTP + audit + docs → **AC-5**

## Consequences

**Positive**: Tracer bullet from publish to ledger; feature 23 reads ready tables.

**Negative / tradeoffs**: Full replay after correction can be heavier; OK for club scale.

## Follow-up

- [ ] Feature 23: S12/S13 UI and Δ (Q30)
- [ ] Notify `tournament.published` rating changed (matrix §8)

## Rationale

See [rationale.md](./rationale.md).
