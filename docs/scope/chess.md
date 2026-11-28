# Slice 4: Турниры и рейтинг (UC04)

Результаты турниров и внутренний LCC Rating. Вся логика рейтинга проверяется тестами на утверждённых примерах до реализации (тут особенно к месту `tdd`). Неделя 8 ТЗ, контрольная точка: «расчёты проходят проверочные примеры».

### 21. Турниры и результаты · done

A08 и UC04: турнир привязан к мероприятию, у него формат, контроль времени, число туров, регламент и отметка «рейтинговый / нерейтинговый»; организатор вносит или импортирует пары и результаты, администратор проверяет и публикует.
**Done when:** поддержаны системы MVP (швейцарская с ручными парами, круговая, свободная встреча) по Q29; неполные и недопустимые результаты (игрок не зарегистрирован, два результата на одну партию, тур вне диапазона) не проходят проверку; свободные партии после турнира записываются отдельно и в рейтинг идут только по правилу Q04; публикация только после подтверждения администратора; после публикации S09 показывает итоговую таблицу с местом, очками, `+W =D −L` и тай-брейками (референсы 09–10); исправление создаёт новую версию, а не перезаписывает старую; закрыты Q15 и Q29.
spec [0025](../specs/0025-tournaments-results/index.md)

- [x] Design it (spec): `/architect турниры и результаты`
- [x] Build it: `/develop турниры и результаты`
  - [x] domain validation + standings (TDD)
  - [x] APIs + CSV + publish outbox
  - [x] Admin A08 + Web S09
        code: `apps/server/src/modules/tournaments/` · `apps/admin/src/features/results/` · `apps/web/src/features/events/`
- [x] Verify it: `/check verify турниры` → `docs/specs/0025-tournaments-results/verify.md`
- [x] Test it: `/test турниры` (domain validation/standings/CSV)
- [ ] Review it: `/check review`
- [x] Document it: CHANGELOG + AGENTS

### 22. LCC Rating · done

A09: расчёт внутреннего рейтинга по утверждённой формуле, протокол изменений в `rating_ledger`, откат и пересчёт от точки изменения с записью в аудит.
**Done when:** формула, стартовый рейтинг и коэффициенты утверждены (Q04) и записаны в спеке; расчёт совпадает с проверочными примерами в тестах; коррекция результата пересчитывает рейтинг от точки изменения, история сохраняется; нигде не используется название «официальный рейтинг ФШР/FIDE».
spec [0026](../specs/0026-lcc-rating/index.md)

- [x] Design it (spec): `/architect LCC Rating`
- [x] Build it: `/develop LCC Rating` · `apps/server/src/modules/rating/` · `apps/admin/src/features/rating/`
- [x] Verify it: `/check verify LCC Rating` · live Elo +20/−20 + A09 ledger/recalculate
  - Elo domain TDD (5 examples)
  - outbox recalculate + seed on grant
  - Admin A09 ledger API
- [x] Test it: `/test LCC Rating` · elo + service + outbox consumer (12)
- [x] Review it: `/check review` · blockers fixed (append-only rebuild)
- [x] Document it: CHANGELOG + AGENTS

### 23. Клубный рейтинг и профиль игрока · done

S12 и S13: таблица рейтинга (ранг, имя, турниры/партии, рейтинг, Δ); профиль со сводкой W/D/L, историей турниров и партий; блок «мой рейтинг» на главной. Ориентир: референсы 31–38.
**Done when:** имена по приватности; в таблице видны Δ за период из Q30 и число партий; предварительный рейтинг новичка помечен по Q04; блок «недавние итоги» на главной показывает последнее завершённое мероприятие с топ-3; в профиле полоска побед/ничьих/поражений и история партий с соперником, цветом и изменением рейтинга; история LCC Rating совпадает с `rating_ledger`; внешний ФШР/FIDE только необязательным полем; профессия только по выбору владельца; закрыт Q30.
spec [0027](../specs/0027-club-rating-profile/index.md)

- [x] Design it (spec): `/architect клубный рейтинг и профиль игрока`
- [x] Build it: `/develop клубный рейтинг`
  - [x] contracts + карта 0001 (`MemberRatingSummary`, leaderboard, history) → AC-1…AC-5
  - [x] `listMemberHistory` + `RatingService` reads + `GET /v1/ratings` → AC-1…AC-4
  - [x] facade home/profile/catalog → AC-4, AC-5
  - [x] Web S12 + S14/S13 + S06/S15 + i18n → AC-6
- [x] Verify it: `/check verify клубный рейтинг` · live leaderboard/home/profile/catalog
- [x] Test it: `/test клубный рейтинг` · leaderboard sort/mask + Δ skip + formatDelta
- [x] Review it (fresh model): `/check review` · majors fixed (read-only getMembers, aggregates, Δ tests)
- [x] Document it: CHANGELOG + AGENTS
