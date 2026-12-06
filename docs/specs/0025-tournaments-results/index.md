# 0025. Турниры и результаты (A08 / S09)

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Организатор вносит пары и результаты турнира, привязанного к мероприятию. Администратор проверяет и публикует. Системы MVP: швейцарская (пары вручную или CSV), круговая, свободная встреча. Исправление создаёт новую версию строки результата, а не перезапись. После публикации на S09 видна итоговая таблица с тай брейками. Пересчёт LCC Rating делает фича 22 по outbox.

## Requirements

**User stories**:

- Как организатор назначенного мероприятия, я вношу или импортирую пары и результаты по турам.
- Как администратор, я вижу ошибки сверки и публикую итоги.
- Как член, я на карточке завершённого турнира вижу таблицу мест, очков и `+W =D −L`.

**Acceptance criteria**:

- **AC-1**: Модуль `tournaments` пишет только в `tournaments` / `games_results`. Статусы: `draft` → `submitted` → `published`; правка после публикации → `corrected` с новой версией строки (`lineage_id`, `is_current`). Публикует только admin/superadmin; вносит результаты organizer своего события или admin.
- **AC-2**: Валидация до submit/publish: оба игрока из регистраций/явки мероприятия; нет двух текущих результатов на одну пару тура; `round_no` в диапазоне 1…rounds (null только для free_play / свободных партий); недопустимые комбинации (один игрок сам с собой) отклоняются с кодом ошибки.
- **AC-3**: Системы Q29: `swiss` | `round_robin` | `free_play`. Тай брейки по умолчанию из Q29 (хранятся в `tournaments.tiebreaks`). Стендинг: место, очки, `+W =D −L`, тай брейки; free_play без тай брейков.
- **AC-4**: CSV импорт по шаблону системы (Q15); ответ со списком ошибок строк без частичной записи при фатальных ошибках (all or nothing в одной транзакции).
- **AC-5**: Свободные партии (`round_no` null) после турнира, если `events.free_play_after`; `is_rated` только при `rating_policy=rated` и free play разрешён (Q04); иначе история без рейтинга.
- **AC-6**: `POST …/publish` пишет audit, outbox `tournament.published` (для фичи 22), статус `published`. Notify участникам через существующий notifications (шаблон `tournament.published`, bot/in_app/push по матрице).
- **AC-7**: API: admin/organizer tournament detail + pairings/results CRUD + validate + submit + publish + correct; member `GET /v1/events/:id/standings` после publish. Admin A08 UI; Web S09 таблица после публикации. Domain standings/tiebreaks test first. typecheck/depcruise green.

## Decision

**Chosen option**: Fill `modules/tournaments` (shell exists). Domain pure functions for validation, standings, tiebreaks (Buchholz cut 1, Buchholz, wins, direct encounter; round robin Sonneborn Berger, direct, wins). HTTP under `/v1/admin/tournaments/:eventId/…` and member standings on events route that delegates to tournaments public API. Rating recalculation deferred to feature 22 via outbox only.

**Assumed**: CSV columns `round,board,white_membership_number,black_membership_number,result` with result enum codes; bye as `bye` with black empty. Organizer may submit; only admin publishes. Feature 22 owns Elo.

**Implementation skills**: `nestjs-feature` · `tdd` · `domain-modeling`

## Build plan

1. [x] Domain: result validation + standings/tiebreaks (TDD) → **AC-2**, **AC-3**
2. [x] Store + application + HTTP admin/member + CSV → **AC-1**, **AC-4**, **AC-5**, **AC-6**
3. [x] Admin A08 + Web S09 standings + i18n + contracts → **AC-7**

## Consequences

**Positive**: Tracer bullet from DB versions to S09 table; rating seam ready.

**Negative / tradeoffs**: No auto pairing; Swiss Manager import later.

## Follow-up

- [ ] Feature 22: consume `tournament.published` / `tournament.corrected`
- [ ] Feature 23: profile W/D/L from published games

## Rationale

See [rationale.md](./rationale.md).
