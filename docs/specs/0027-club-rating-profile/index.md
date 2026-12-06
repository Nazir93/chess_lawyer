# 0027. Клубный рейтинг и профиль игрока (S12, S13, S06)

**Date**: 2026-11-28
**Status**: Done

## Summary

Члены клуба видят таблицу LCC Rating, чужой профиль с историей и блок «мой рейтинг» на главной. Рейтинг и Δ читает модуль `rating` из уже посчитанных таблиц. Карточка игрока остаётся в каталоге S14. Сборку ответов profile/catalog с рейтингом делает фасад `home` (или тонкий facade), чтобы не было цикла модулей. Нигде нет названия «официальный ФШР/FIDE».

## Requirements

**User stories**:

- Как член, я открываю S12 и вижу ранги, рейтинг, Δ за последний свой рейтинговый турнир (Q30) и пометку новичка.
- Как член, я открываю карточку другого члена (S13 через S14) и вижу сводку W/D/L, историю турниров и партий.
- Как член, на главной я вижу свой рейтинг и недавние итоги (топ 3 последнего опубликованного турнира).

**Acceptance criteria**:

- **AC-1**: `GET /v1/ratings?limit=&cursor=` с policy **`membershipReadHome`** (только active). Список всех **active** членов (`LEFT JOIN member_ratings`, fallback rating 1200 / games 0). Сортировка: `lccRating` desc, `ratedGamesCount` desc, `membership.number` asc, `membership.id` asc. Поля: `rank` (подряд `row_number` по этой сортировке), `membershipId`, `userId`, `displayName`, `avatarUrl`, `rating`, `delta`, `provisional`, `tournamentsCount`, `ratedGamesCount`, `catalogVisible` (bool: `showInCatalog !== false`). Opaque cursor (base64url тройки + id). Default `limit=50`, max `100`. Члены с `showInCatalog=false`: `displayName` = i18n «Скрытый участник», `avatarUrl=null`, `userId`/`membershipId` отдаются, UI **не** делает ссылку на карточку. Admin viewer: реальные имена (как в каталоге).
- **AC-2**: `delta` (Q30) = `newRating − oldRating` из строки члена в **актуальном прогоне турнира** (`calculationRunId` = latest ledger row by `(calculatedAt, id)` **для турнира**, как в `RatingStore.latestRunForTournament`). «Последний рейтинговый турнир члена» = среди `published|corrected` с `ratingPolicy=rated`, где в **актуальном** прогоне есть строка этого члена, max `publishedAt` (tiebreak `tournament.id`). Нет таких → `delta: null`.
- **AC-3**: `provisional: true` при `ratedGamesCount < 10`. Бейдж «новичок»; рейтинг виден.
- **AC-4**: Карточка каталога и свой профиль отдают `rating: MemberRatingSummary` (никогда null; fallback 1200/0/`provisional`/delta null). Поля: `rating`, `provisional`, `delta`, `wins`, `draws`, `losses`, `ratedGamesCount`, `tournamentsCount`. `tournamentHistory` (до 20, `publishedAt` desc): `eventId`, `tournamentId`, `title`, `startAt`, `ratingPolicy`, `place` (целое из standings), `points`, `ratingDelta` (null если unrated или нет строки в актуальном прогоне). `games` (до 50, те же турниры, order `publishedAt` desc, `roundNo`, `boardNo`): только **rated non-forfeit/bye**; `color` `white|black`; `result` `win|draw|loss` с точки зрения члена; `timeControl` как в `tournaments.time_control`; `opponentLabel` + optional `opponentUserId` (null и без ссылки, если скрыт/удалён/не в каталоге для не-админа → метка «Скрытый участник»). `showInCatalog=false` → 404 detail для не-админа (как 0021).
- **AC-5**: `GET /v1/home`: `sections.myRating` = тот же `MemberRatingSummary`. `sections.recentResults`: последний турнир со статусом `published|corrected` по `publishedAt` desc; топ 3 standings (`place`, `displayName` с маской каталога, `points`) + `eventId`, `title`, `startAt`. Меньше 3 игроков — отдать сколько есть. Нет турниров → null. `GET /v1/me/profile.rating` = тот же summary (S15).
- **AC-6**: Web S12 (nav «Рейтинг»), S14 detail как S13, S06 myRating + recentResults, S15 сводка; `RatingRow` / `WdlBar`; i18n; format Δ `+N`/`−N`/`0`/`—`; grep-тест: в словарях нет «официальный ФШР/FIDE» про LCC; typecheck/depcruise green.

## Decision

**Chosen option**: Member reads in `rating` (`GET /v1/ratings`, summary, history). **Facade assembly** for catalog/profile responses: `profiles` does **not** import `rating`. `home` (facade) depends on `rating` + `tournaments` + existing deps; catalog detail and profile rating fields are filled by controllers/facade that already sit above both modules (extend `home` HTTP or thin glue in the same facade module). S13 = extended S14. Tournaments expose `listMemberHistory(memberId)` (games + standings row + event title/date/timeControl) so `rating` does not import `events`.

**Assumed**:

- Актуальность прогона = tournament-level latest run (не max по строкам одного члена).
- `tournamentsCount` = distinct rated published/corrected tournaments with ≥1 rated non-forfeit game (`is_current`), computed on read for the page.
- W/D/L и `games` = только rated non-forfeit/bye; `tournamentHistory` включает и unrated evenings (Δ null).
- Tournament Δ only in history header (`ratingDelta` on tournament), not duplicated on each game row.
- Scale: club ≤ ~1000; global `row_number` per page OK.
- Cursor opaque; mid-scroll rating drift may skip/duplicate one row (known limitation).

**Implementation skills**: `nestjs-feature` · `telegram-miniapps` · `tdd`

## Feature design

### Value sourcing

| Value                                                    | Source                                                                                                            |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `rating` / `ratedGamesCount`                             | `member_ratings` or fallback 1200/0                                                                               |
| `provisional`                                            | `ratedGamesCount < 10`                                                                                            |
| `delta` (Q30)                                            | Ledger row in tournament’s latest `calculationRunId` for member’s last qualifying tournament                      |
| `rank`                                                   | SQL `row_number()` over leaderboard order                                                                         |
| `displayName` / `avatarUrl` / mask                       | `profiles` (+ files); S12 mask when `!catalogVisible`                                                             |
| `opponentLabel`                                          | `profiles.resolveOpponentLabels(viewer, ids)` (single mask, no copy)                                              |
| W/D/L, games, place, points, title, startAt, timeControl | `TournamentsService.listMemberHistory` (+ standings compute, event fields via tournaments→events already allowed) |
| Home `recentResults`                                     | `home` + `TournamentsService` latest published + standings top 3                                                  |
| `MemberRatingSummary` everywhere                         | `RatingService.getMemberSummary(membershipId)`                                                                    |

### Contracts (Zod)

- `MemberRatingSummarySchema` — shared by home `myRating`, `MyProfile.rating`, `CatalogMemberDetail.rating`
- `RatingLeaderboardResponseSchema` — `{ items, nextCursor }`
- `MemberTournamentHistoryItemSchema`, `MemberGameHistoryItemSchema`
- Catalog: `tournamentHistory: array`, `games: array` (replace `z.never()` / null stubs)

### API

| Endpoint                          | Policy                | Notes                                                                                |
| --------------------------------- | --------------------- | ------------------------------------------------------------------------------------ |
| `GET /v1/ratings`                 | `membershipReadHome`  | Leaderboard in `rating` module                                                       |
| `GET /v1/catalog/members/:userId` | `profiles.readPublic` | Base from profiles; rating+history attached by facade without profiles→rating import |
| `GET /v1/me/profile`              | own                   | rating via facade                                                                    |
| `GET /v1/home`                    | `membershipReadHome`  | myRating + recentResults                                                             |

No new tables. No writes.

### Module edges (also patch 0001 map)

| Module        | May depend on                                                                                                                     |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `rating`      | `access`, `tournaments`, `membership`, `profiles` (labels only), `files` (avatar URLs optional via profiles), `settings`, `audit` |
| `profiles`    | `access`, `files`, `audit` — **no** `rating`, **no** `tournaments`                                                                |
| `home`        | `access`, `membership`, `profiles`, `events`, **`rating`**, **`tournaments`**                                                     |
| `tournaments` | existing + keep reading profiles for labels; add public `listMemberHistory`                                                       |

Facade pattern: Nest providers in `home` (or a small `member-read` facade colocated with home) call `Profiles*` + `RatingService` + `TournamentsService` and shape catalog/profile DTOs if current controllers stay thin — prefer extending home facade + adjusting catalog/profile controllers to inject a `MemberPublicReadService` exported from `home` (breaks cycles the same way `/v1/home` already does).

### Critical tests

| Scenario                                                                                | AC         |
| --------------------------------------------------------------------------------------- | ---------- |
| Leaderboard order, provisional, hidden name mask                                        | AC-1, AC-3 |
| Delta uses tournament latest run; member dropped after correction → not that tournament | AC-2       |
| Catalog hidden → 404; visible gets summary + history limits                             | AC-4       |
| Home myRating + recentResults; profile rating                                           | AC-5       |
| depcruise: no profiles→rating, no profiles→tournaments                                  | AC-6       |
| i18n has no «официальный ФШР/FIDE» for LCC                                              | AC-6       |

## Build plan

1. [x] Update 0001 dependency map; contracts (`MemberRatingSummary`, leaderboard, history) → **AC-1**–**AC-5**
2. [x] `TournamentsService.listMemberHistory` + `RatingService` list/summary/Δ + `GET /v1/ratings` → **AC-1**–**AC-4**
3. [x] Facade: home myRating/recentResults + profile/catalog rating fields → **AC-4**, **AC-5**
4. [x] Web S12 + S14/S13 + S06/S15 + i18n + tests → **AC-6**

## Consequences

**Positive**: No module cycles; Elo only from ledger; one catalog surface for S13; Q30/Q04 explicit.

**Negative / tradeoffs**: Facade grows; S12 still lists hidden members (masked); standings recomputed per history card (capped at 20).

## Follow-up

- [ ] Optional year filter on S12
- [ ] Notify «рейтинг изменился» after publish (TZ §8)
- [ ] Personal head-to-head (TZ optional)
- [ ] Materialized standings if N grows (not MVP)

## Rationale

See [rationale.md](./rationale.md).
