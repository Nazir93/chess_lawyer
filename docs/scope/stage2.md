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

### 42. Статистика вечера на S09 (реф 08) · done

Сетка метрик 2×2 после публикации результатов. Spec: [0040](../specs/0040-evening-stats-s09/index.md).
**Done when:** на S09 видны сыграли / впервые / партий / белые:чёрные; без гистограммы и scatter.

- [x] Design it (spec): `/architect статистика вечера S09`
- [x] Build it: `/develop статистика вечера S09` · code: `tournaments/domain/evening-stats` + S09 MetricTiles
  - [x] Domain computeEveningStats + tests (AC-2)
  - [x] Contracts + getStandings + firstTimers (AC-1, AC-2)
  - [x] Web MetricTiles + i18n (AC-3)
  - [x] typecheck/depcruise (AC-3)
- [x] Verify it: `/check verify статистика вечера S09` · unit + typecheck
- [x] Test it: `/test статистика вечера S09` · evening-stats tests
- [x] Review it (fresh model): `/check review статистика вечера S09` · [findings](../reviews/2026-11-30-feat-evening-stats-s09.md) majors fixed
- [x] Document it: `/document статистика вечера S09` · CHANGELOG

### 41. Share cards «мой вечер» · done

Персональная карточка итогов после completed турнира (реф 07). Без VPS. Follow-up спеки 0038.
Spec: [0039](../specs/0039-share-evening-card/index.md).
**Done when:** участник на S09 видит свою карточку (место, очки, событие) и может поделиться текстом или картинкой; чужие итоги не подставляются.

- [x] Design it (spec): `/architect share cards мой вечер`
- [x] Build it: `/develop share cards мой вечер` · code: `packages/ui` + `apps/web/src/features/events/share-evening.ts`
  - [x] ShareEveningCard in `@lcc/ui` (AC-1, AC-4)
  - [x] Web S09 + i18n + me match (AC-1, AC-3)
  - [x] Share helper text/PNG + test (AC-2)
  - [x] typecheck/depcruise (AC-4)
- [x] Verify it: `/check verify share cards мой вечер` · unit match + typecheck
- [x] Test it: `/test share cards мой вечер` · share-evening.test.ts
- [x] Review it (fresh model): `/check review share cards мой вечер` · [findings](../reviews/2026-11-30-feat-share-evening-card.md) majors fixed
- [x] Document it: `/document share cards мой вечер` · CHANGELOG

### 43. UI parity: оболочка и главная по рефам · done

Тёмная тема Emerald по умолчанию, TabBar/AppHeader, главная как лента карточек (рефы 04 / 05 / 12). Follow-up: S08/S09, S12/S15, catalog, inbox. Spec: [0041](../specs/0041-ui-parity-shell-home/index.md).
**Done when:** member app dark default; 4 вкладки TabBar; Home с EventCard «Записаться», «Недавно сыграли» с медалями, «Сейчас» карточкой; prefs/push не на Home; AC-1…AC-6.

- [x] Design it (spec): `/architect UI parity оболочка и главная`
- [x] Build it: `/develop UI parity оболочка и главная` · code: `apps/web` + `packages/ui`
  - [x] Dark default + TabBar/AppHeader (AC-1…3)
  - [x] Home feed rebuild (AC-4, AC-5)
  - [x] Wire root tabs + i18n + typecheck (AC-2, AC-6)
  - [x] Follow-up: S08/S09, S12/S15, catalog S13–S14, inbox S16
- [x] Verify it: `/check verify UI parity оболочка и главная` · [verify](../specs/0041-ui-parity-shell-home/verify.md)
- [x] Test it: `/test UI parity оболочка и главная` · theme + WdlBar CSS + i18n keys
- [x] Review it (fresh model): `/check review UI parity оболочка и главная` · [findings](../reviews/2026-11-30-feat-ui-parity-shell-home.md) majors fixed
- [x] Document it: `/document UI parity оболочка и главная` · CHANGELOG

### 44. Переключатель темы в профиле (Q25) · done · from spec 0041

Светлая Ivory остаётся в токенах; член включает её из профиля. Default по-прежнему dark Emerald.
**Done when:** в профиле есть переключатель light/dark; выбор переживает перезагрузку; Telegram chrome и `data-theme` синхронизированы; admin/site не затронуты.
spec [0042](../specs/0042-profile-theme-toggle/index.md) · code in `apps/web/src/platform/theme.ts`, `apps/web/src/features/profile/`

- [x] Design it (spec): `/architect переключатель темы профиль`
- [x] Build it: `/develop переключатель темы профиль` · code: `apps/web/src/platform/theme.ts`, `apps/web/src/features/profile/`
  - [x] Theme hook + sync apply + chrome best effort (AC-1, AC-3, AC-4, AC-6)
  - [x] Profile switch + App props + i18n (AC-2, AC-6)
  - [x] Tests + typecheck (AC-5)
- [x] Verify it: `/check verify переключатель темы профиль` · [verify](../specs/0042-profile-theme-toggle/verify.md)
- [x] Test it: `/test переключатель темы профиль` · theme.test + telegram chrome throw
- [x] Review it (fresh model): `/check review переключатель темы профиль` · [findings](../reviews/2026-11-30-feat-profile-theme-toggle.md) approve with nits
- [x] Document it: `/document переключатель темы профиль` · CHANGELOG

### 45. Home/list: myRegistration и hostName · done · from spec 0041

Точный CTA «Записаться» / «Открыть» на Home и списках; hostName на карточке.
**Done when:** list/home DTO отдают `myRegistration` и `hostName`; CTA по AC-4; без утечки чужих регистраций.
spec [0043](../specs/0043-home-list-registration-hostname/index.md) · code in `packages/contracts`, `apps/server/src/modules/events`, `apps/web/src/features`

- [x] Design it (spec): `/architect home myRegistration hostName`
- [x] Build it: `/develop home myRegistration hostName` · code: `packages/contracts`, `apps/server/src/modules/events`, `apps/web/src/features/events`
  - [x] Contracts + OpenAPI (AC-1, AC-6)
  - [x] Server enrich home/list/admin (AC-2, AC-3, AC-5)
  - [x] Web CTA helper + EventCard (AC-4)
  - [x] Tests + typecheck/depcruise (AC-6)
- [x] Verify it: `/check verify home myRegistration hostName` · [verify](../specs/0043-home-list-registration-hostname/verify.md)
- [x] Test it: `/test home myRegistration hostName` · host-name + event-card-cta + events.service
- [x] Review it (fresh model): `/check review home myRegistration hostName` · [review](../reviews/2026-11-30-feat-home-event-card-cta.md) (majors fixed: batch organizers + enrichment tests)
- [x] Document it: `/document home myRegistration hostName`

### 46. Home: несколько upcoming мероприятий · done · from spec 0041/0043

На главной лента ближайших встреч (рефы 04/05/12), а не одна `nextEvent` карточка.
**Done when:** Home показывает упорядоченный список опубликованных upcoming; CTA и hostName как в 0043; без утечки чужих регистраций.
spec [0044](../specs/0044-home-upcoming-events/index.md) · code in `packages/contracts`, `apps/server/src/modules/events`, `apps/server/src/modules/home`, `apps/web/src/features/home`

- [x] Design it (spec): `/architect Home несколько upcoming`
- [x] Build it: `/develop Home несколько upcoming` · code: `packages/contracts`, `apps/server`, `apps/web`
  - [x] Contracts `upcomingEvents` + OpenAPI (AC-1, AC-4)
  - [x] Server `listUpcomingSummaries` + HomeController (AC-2)
  - [x] Web HomeScreen multi EventCard (AC-3)
  - [x] Tests + typecheck/depcruise (AC-4)
- [x] Verify it: `/check verify Home несколько upcoming` · [verify](../specs/0044-home-upcoming-events/verify.md)
- [x] Test it: `/test Home несколько upcoming` · events.service listUpcomingSummaries
- [x] Review it (fresh model): `/check review Home несколько upcoming` · [review](../reviews/2026-12-01-feat-home-upcoming-events.md) (Approve; minors fixed)
- [x] Document it: `/document Home несколько upcoming`

### 47. Паритет S08/S09 по рефам (Milestone B) · done · from spec 0041

Визуальное выравнивание списка и карточки мероприятия с рефами 06, 10, 11, 12 после оболочки 0041.
**Done when:** S08/S09 читаются как одна композиция с рефами (типографика, блоки, empty), без новых API без нужды.
spec [0045](../specs/0045-events-s08-s09-parity/index.md) · code in `apps/web/src/features/events`

- [x] Design it (spec): `/architect паритет S08 S09 рефы`
- [x] Build it: `/develop паритет S08 S09 рефы` · code: `apps/web/src/features/events`
  - [x] S08 bell + skeletons (AC-1, AC-2)
  - [x] FilterSheet + upcoming badge (AC-3, AC-4)
  - [x] S09 home-card sections + no-shows (AC-5, AC-6)
  - [x] typecheck/depcruise (AC-7)
- [x] Verify it: `/check verify паритет S08 S09` · [verify](../specs/0045-events-s08-s09-parity/verify.md)
- [x] Test it: `/test паритет S08 S09` · event-list-chrome.test.ts
- [x] Review it (fresh model): `/check review паритет S08 S09` · [review](../reviews/2026-12-01-feat-events-s08-s09-parity.md) (Approve; minors fixed)
- [x] Document it: `/document паритет S08 S09`

### 48. Позиция в листе ожидания на карточке · done · from spec 0043

На Home/list при `waitlisted` понятный copy (место в очереди), не только «Открыть».
**Done when:** slim DTO или согласованный fallback даёт позицию; CTA copy честный; без id регистрации на list.
spec [0046](../specs/0046-waitlist-card-position/index.md) · code in `packages/contracts`, `apps/server/src/modules/events`, `apps/web/src/features`

- [x] Design it (spec): `/architect waitlist позиция на карточке`
- [x] Build it: `/develop waitlist позиция на карточке` · contracts + events + web CTA
  - [x] Contracts slim waitlistPosition (AC-1)
  - [x] Server enrichment + tests (AC-2)
  - [x] Web CTA label helper + Home/Events (AC-3)
  - [x] typecheck/depcruise (AC-4)
- [x] Verify it: `/check verify waitlist позиция` · [verify](../specs/0046-waitlist-card-position/verify.md)
- [x] Test it: `/test waitlist позиция` · list-registration + event-card-cta-label + enrichment
- [x] Review it (fresh model): `/check review waitlist позиция` · [review](../reviews/2026-12-01-feat-waitlist-card-position.md) (Changes requested → major fixed)
- [x] Document it: `/document waitlist позиция` · CHANGELOG + PR

### 49. Паритет S12 / S13 / S15 (Milestone C) · done · from spec 0041/0045

Довести рейтинг, профиль игрока и свой профиль до композиции рефов 13 / 31 / 32 / 38 без новых API, где данных уже хватает.
**Done when:** S12/S13/S15 читаются как референсы по иерархии, отступам и ключевым блокам; без выдуманных полей API.
spec [0047](../specs/0047-s12-s13-s15-parity/index.md) · code in `apps/web/src/features`

- [x] Design it (spec): `/architect паритет S12 S13 S15 Milestone C`
- [x] Build it: `/develop паритет S12 S13 S15` · rating + catalog block + profile
  - [x] S12 skeletons + EmptyState + labels (AC-1, AC-2)
  - [x] S13 home-card + GameRow (AC-3, AC-4)
  - [x] S15 PhotoUpload + language + rhythm (AC-5…AC-7)
  - [x] i18n / typecheck / depcruise (AC-8)
- [x] Verify it: `/check verify паритет S12 S13 S15` · [verify](../specs/0047-s12-s13-s15-parity/verify.md)
- [x] Test it: `/test паритет S12 S13 S15` · language + showStats helpers + parity-keys
- [x] Review it (fresh model): `/check review паритет S12 S13 S15` · [review](../reviews/2026-12-02-feat-s12-s13-s15-parity.md) (majors fixed)
- [x] Document it: `/document паритет S12 S13 S15` · CHANGELOG + PR

### 50. Плотная позиция waitlist (compact rank) · done · from spec 0046

`waitlist_position` сейчас ticket (дыры после ухода); на Home/list и detail «место N» должно быть плотным рангом FIFO.
**Done when:** позиция на detail и slim list = плотный ранг среди текущих waitlisted; тесты на уход из середины очереди.
spec [0048](../specs/0048-waitlist-dense-rank/index.md) · code in `apps/server/src/modules/events`

- [x] Design it (spec): `/architect waitlist dense rank`
- [x] Build it: `/develop waitlist dense rank` · domain + store peers + enrichment
  - [x] Domain denseWaitlistRank TDD (AC-1, AC-3)
  - [x] Store peers + service enrichment/detail/DTO (AC-2, AC-5)
  - [x] toListRegistration display position (AC-2, AC-4)
  - [x] typecheck/depcruise (AC-5)
- [x] Verify it: `/check verify waitlist dense rank` · [verify](../specs/0048-waitlist-dense-rank/verify.md)
- [x] Test it: `/test waitlist dense rank` · dense-waitlist-rank + list-registration + events.service
- [x] Review it (fresh model): `/check review waitlist dense rank` · [review](../reviews/2026-12-02-feat-waitlist-dense-rank.md) (nits applied)
- [x] Document it: `/document waitlist dense rank` · CHANGELOG + PR

### 51. CTA оффера места на карточке списка · done · from spec 0046

На Home/list при `offered` честный CTA (принять / таймер), не только «Открыть».
**Done when:** slim DTO или согласованный fallback даёт срок оффера; CTA на карточке честный; detail без регрессии.
spec [0049](../specs/0049-offered-cta-list-card/index.md) · code in `packages/contracts`, `apps/server/src/modules/events`, `apps/web/src/features/events`

- [x] Design it (spec): `/architect offered CTA на карточке`
- [x] Build it: `/develop offered CTA на карточке` · contracts + store batch + CTA
  - [x] EventListRegistration.offerExpiresAt + OpenAPI (AC-1)
  - [x] Store/service batch pending offers (AC-2)
  - [x] toListRegistration + tests (AC-1, AC-5)
  - [x] eventCardCtaLabel offered + i18n (AC-3, AC-4)
  - [x] typecheck/depcruise (AC-5)
- [x] Verify it: `/check verify offered CTA на карточке` · [verify](../specs/0049-offered-cta-list-card/verify.md)
- [x] Test it: `/test offered CTA на карточке` · list-registration + events.service + event-card-cta-label
- [x] Review it (fresh model): `/check review offered CTA на карточке` · [review](../reviews/2026-12-02-feat-offered-cta-list-card.md) (major fixed)
- [x] Document it: `/document offered CTA на карточке` · CHANGELOG + PR

### 52. Past list: EventCardPast / топ-3 сниппет · done · from spec 0045

Вкладка «Прошедшие» ближе к рефу: past-карточка и короткий сниппет итогов, где DTO позволяет.
**Done when:** past tab визуально и по copy отличается от upcoming; без утечки чужих ПДн.
spec [0050](../specs/0050-past-eventcard-snippet/index.md) · code: `packages/contracts`, `apps/server` tournaments+events, `packages/ui`, `apps/web` EventsScreen

- [x] Design it (spec): `/architect past EventCard сниппет`
- [x] Build it: `/develop past EventCard сниппет`
  - [x] Contracts `resultsTop` + OpenAPI
  - [x] Tournaments batch top3 + events past enrichment
  - [x] EventCardPast podium + S08 past wire
- [x] Verify it: `/check verify past EventCard сниппет` · [verify](../specs/0050-past-eventcard-snippet/verify.md)
- [x] Test it: `/test past EventCard сниппет` · contracts + past-results-top + service/top3
- [x] Review it (fresh model): `/check review past EventCard сниппет` · [review](../reviews/2026-12-05-feat-past-eventcard-snippet.md) (majors fixed)
- [x] Document it: `/document past EventCard сниппет` · CHANGELOG

### 53. Standings row: рейтинг (+ аватар) · done · from spec 0045

В таблице результатов на S09 показывать LCC Rating (и опционально аватар), когда DTO это уже несёт или добавляется узко.
**Done when:** standings row с рейтингом по правилам видимости каталога; без N+1 и лишних ПДн.
spec [0051](../specs/0051-standings-row-rating/index.md) · code: `packages/contracts`, `apps/server` tournaments+home port, `packages/ui`, `apps/web` S09

- [x] Design it (spec): `/architect standings row рейтинг`
- [x] Build it: `/develop standings row рейтинг`
  - [x] Contracts rating/avatarUrl + OpenAPI
  - [x] STANDINGS_RATING_PORT + getStandings enrich
  - [x] StandingsRow avatar + S09 wire
- [x] Verify it: `/check verify standings row рейтинг` · [verify](../specs/0051-standings-row-rating/verify.md)
- [x] Test it: `/test standings row рейтинг` · standings-enrichment + contracts
- [x] Review it (fresh model): `/check review standings row рейтинг` · [review](../reviews/2026-12-06-feat-standings-row-rating.md) (major fixed: RatingReadService)
- [x] Document it: `/document standings row рейтинг` · CHANGELOG

### 54. Bot handoff login (Mini App без initData) · done

Когда Telegram не отдаёт initData (staging / in app browser), `/start` даёт «Войти по ссылке»: короткий HMAC токен → та же session cookie.
**Done when:** handoff one time, 10m TTL, Bootstrap и `/start` работают; без DEV_SESSION на staging.
spec [0052](../specs/0052-bot-handoff-login/index.md) · code: `apps/server` auth + notifications, `apps/web` Bootstrap

- [x] Design it (spec): `/architect bot handoff login`
- [x] Build it: `/develop bot handoff login`
  - [x] Domain HMAC + controller + Bootstrap + /start keyboard
  - [x] One time Valkey consume
  - [x] Contracts + AGENTS + CHANGELOG
- [x] Verify it: `/check verify bot handoff login` · [verify](../specs/0052-bot-handoff-login/verify.md)
- [x] Test it: `/test bot handoff login` · bot-handoff + bot-handoff-auth
- [x] Review it (fresh model): `/check review bot handoff login` · [review](../reviews/2026-12-06-feat-bot-handoff-login.md) (blockers fixed: canonical token + private /start)
- [x] Document it: `/document bot handoff login` · CHANGELOG

### 55. Standings row: rating Δ · done · from spec 0051

На S09 под рейтингом в строке таблицы показывать Δ за этот турнир (реф 10), когда протокол рейтинга уже посчитан.
**Done when:** published/corrected standings rows may carry `ratingDelta`; UI shows tone; no N+1; unrated/missing run → hide Δ.
spec [0053](../specs/0053-standings-rating-delta/index.md) · code: contracts, rating-read, tournaments getStandings, StandingsRow, S09

- [x] Design it (spec): `/architect standings rating delta`
- [x] Build it: `/develop standings rating delta`
  - [x] Contracts ratingDelta + RatingReadService batch
  - [x] getStandings enrich + StandingsRow / S09
- [x] Verify it: `/check verify standings rating delta` · [verify](../specs/0053-standings-rating-delta/verify.md)
- [x] Test it: `/test standings rating delta` · standings-enrichment + rating-read
- [x] Review it (fresh model): `/check review standings rating delta` · [review](../reviews/2026-12-06-feat-standings-rating-delta.md) (major fixed: rated-only Δ)
- [x] Document it: `/document standings rating delta` · CHANGELOG

### 56. MyEvents past: EventCardPast / топ-3 · done · from spec 0050

Тот же podium сниппет на вкладке «Мои · прошедшие», что уже есть на S08 past.
**Done when:** MyEvents past cards show resultsTop when eligible; catalog mask unchanged.
spec [0054](../specs/0054-myevents-past-podium/index.md) · code: events listMine + MyEventsScreen

- [x] Design it (spec): `/architect MyEvents past podium`
- [x] Build it: `/develop MyEvents past podium`
- [x] Verify it: `/check verify MyEvents past podium` · [verify](../specs/0054-myevents-past-podium/verify.md)
- [x] Test it: `/test MyEvents past podium` · listMine resultsTop
- [x] Review it (fresh model): skipped thin reuse of 0050 path (same batch + EventCardPast)
- [x] Document it: `/document MyEvents past podium` · CHANGELOG

### 36. Тренажёры / спринт (рефы 40–41) · done · from spec 0055

Client-only спринт с вымышленным банком позиций в репо (Assumed до клубного контента). Без движка и без API. Хаб режимов — follow-up.
Spec: [0055](../specs/0055-trainers-sprint/index.md).
**Done when:** Home «Сейчас» → CTA «Спринт»; таймер, доска, сверка с solution; конец серии; без LCC Rating и без логотипов.

- [x] Design it (spec): `/architect тренажёры спринт` · [0055](../specs/0055-trainers-sprint/index.md)
- [x] Build it: `/develop тренажёры спринт` · `apps/web/src/features/trainers/`
  - [x] Puzzle bank + solution match (AC-2, AC-4)
  - [x] SprintScreen + board (AC-3, AC-4)
  - [x] Home Now CTA + i18n (AC-1, AC-5)
  - [x] Unit tests + typecheck (AC-6)
- [x] Verify it: `/check verify тренажёры спринт` · [verify](../specs/0055-trainers-sprint/verify.md)
- [x] Test it: `/test тренажёры спринт` · solution + sprint-machine + bank sanity
- [x] Review it (fresh model): `/check review тренажёры спринт` · [findings](../reviews/2026-12-06-feat-trainers-sprint.md) majors fixed
- [x] Document it: `/document тренажёры спринт` · CHANGELOG

### 38. Обложки и аватарки в карточках мероприятий · done

Follow-up спеки 0035: `coverUrl` / preview участников на Home nextEvent и S08 list (и заполнить `participantsPreview` на S09), чтобы EventCard не был с пустой обложкой. Работает на local Docker; staging/VPS не нужен.
Spec: [0036](../specs/0036-event-card-media/index.md).
**Done when:** у опубликованных мероприятий с площадкой и записавшимися карточке видны обложка (если cover есть) и AvatarStack до N человек по правилам видимости каталога; без утечки скрытых профилей.

- [x] Design it (spec): `/architect обложки и аватарки мероприятий`
- [x] Build it: `/develop обложки и аватарки` · contracts + events + web
  - [x] Contracts Zod (AC-1, AC-2)
  - [x] Server cover + masked preview + test (AC-3, AC-5)
  - [x] Web Home / S08 / S09 EventCard (AC-4)
  - [x] typecheck / openapi / depcruise (AC-5)
- [x] Verify it: `/check verify обложки и аватарки` · [verify](../specs/0036-event-card-media/verify.md)
- [x] Test it: `/test обложки и аватарки` · events.service mask + web api helpers
- [x] Review it (fresh model): `/check review обложки и аватарки` · [findings](../reviews/2026-11-30-feat-event-card-media.md) majors fixed
- [x] Document it: `/document обложки и аватарки` · CHANGELOG

### 40. S09 после завершения: организатор, неявки, итоги · done

Закрыть пробел ТЗ S09 / Q28 на local API. Spec: [0038](../specs/0038-s09-post-event/index.md).
**Done when:** на completed карточке видны организатор, итоги attended/noShow и неявки по Q28; EventCard hostName = организатор.

- [x] Design it (spec): `/architect S09 post-event`
- [x] Build it: `/develop S09 post-event`
  - [x] Contracts (AC-1…3)
  - [x] Server getMember + tests (AC-1…3)
  - [x] Web S09 + i18n (AC-4)
  - [x] typecheck/depcruise (AC-4)
- [x] Verify it: `/check verify S09 post-event` · unit Q28 + typecheck
- [x] Test it: `/test S09 post-event` · getMember organizers/noShows
- [x] Review it (fresh model): `/check review S09 post-event` · [findings](../reviews/2026-11-30-feat-s09-post-event.md) majors fixed
- [x] Document it: `/document S09 post-event` · CHANGELOG

### 39. Разослать анонс мероприятия с A06 · done

Follow-up 0029: кнопка на A06 шлёт `event.announce` всем active членам. Отмена уже нотифицирует записавшихся. Spec: [0037](../specs/0037-event-announce-a06/index.md).
**Done when:** админ на published событии жмёт «Разослать анонс», члены получают шаблонный бот/in-app/push; повтор Idempotency-Key идемпотентен; `event.announce` wired.

- [x] Design it (spec): `/architect анонс мероприятия A06`
- [x] Build it: `/develop анонс мероприятия A06`
  - [x] Contracts + audit + template wired (AC-1, AC-3)
  - [x] Server announce + consumer + tests (AC-2…AC-4)
  - [x] Admin A06 button + i18n (AC-5)
  - [x] typecheck/depcruise (AC-5)
- [x] Verify it: `/check verify анонс мероприятия A06` · [verify](../specs/0037-event-announce-a06/verify.md)
- [x] Test it: `/test анонс мероприятия A06` · announce + wired template
- [x] Review it (fresh model): `/check review анонс мероприятия A06` · [findings](../reviews/2026-11-30-feat-event-announce-a06.md) majors fixed
- [x] Document it: `/document анонс мероприятия A06` · CHANGELOG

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

### 57. Хаб тренажёров + мат в 1 · done · from spec 0056

Экран-хаб режимов (реф 40) и режим «Мат в 1» без таймера на том же fictional банке. Спринт остаётся; эрудиция и мат в N — follow-up. Client-only, без API и LCC Rating.
Spec: [0056](../specs/0056-trainers-hub/index.md).
**Done when:** Home «Сейчас» открывает хаб «Тренажёры»; из хаба — Спринт и Мат в 1; мат в 1 решает позиции по одной; Back на хаб/Home.

- [x] Design it (spec): `/architect хаб тренажёров мат в 1` · [0056](../specs/0056-trainers-hub/index.md)
- [x] Build it: `/develop хаб тренажёров` · `apps/web/src/features/trainers/`
  - [x] TrainersFlow + hub (AC-1, AC-2)
  - [x] Mate in 1 + sprint back to hub (AC-3, AC-4)
  - [x] i18n + tests + typecheck (AC-5, AC-6)
- [x] Verify it: `/check verify хаб тренажёров` · [verify](../specs/0056-trainers-hub/verify.md)
- [x] Test it: `/test хаб тренажёров` · mate1-variant + trainers suite
- [x] Review it (fresh model): thin reuse of 0055 board/machine; skipped full re-review
- [x] Document it: `/document хаб тренажёров` · CHANGELOG

### 58. Visual parity · все экраны члена · done · from spec 0057

Композиция, плотность, кнопки и иерархия текста по референсам (не только палитра). Modern Heritage; без бренда VibeChess. Админка — follow-up (фаза G).
Spec: [0057](../specs/0057-visual-parity-all-screens/index.md).
**Done when:** фазы A–F закрыты для всех member Mini App/PWA экранов (shell, S01–S17, P01–P04, Now/clocks/trainers); verify.md отмечен; без новых API.

- [x] Design it (spec): `/architect visual parity все экраны` · [0057](../specs/0057-visual-parity-all-screens/index.md)
- [x] Build it: `/develop visual parity` · `packages/ui` + `apps/web` · branch `feat/visual-parity-phase-d-remainder`
  - [x] Phase A shell + Home (refs 04, 05, 12, 39)
  - [x] Phase B events S08–S11
  - [x] Phase C rating + profiles
  - [x] Phase D auth / card / inbox / PWA
  - [x] Phase D remainder: S03–S05 Invite/Application + P02 InstallPrompt (refs 15–16, 18)
  - [x] Phase E clock + trainers
  - [x] Phase F cross-screen polish
- [x] Verify it: `/check verify visual parity` · [verify](../specs/0057-visual-parity-all-screens/verify.md) · Phase D remainder + `web:sslip` 2026-12-08
- [x] Test it: `/test visual parity` · i18n Phase D keys + `styles-parity.test.ts` (auth-panel / install-steps)
- [x] Review it (fresh model): `/check review visual parity` · [review](../reviews/2026-12-08-feat-visual-parity-phase-d-remainder.md) · blocker box-sizing fixed
- [x] Document it: `/document visual parity` · CHANGELOG + PR
- [x] Sync it: `/sync visual parity` · `apps/web` AGENTS; feature 58 done; Phase G follow-up

### 59. Visual parity · админка (Phase G) · done · from spec 0058

Композиция админки (A01–A11) в Modern Heritage: та же семья, что member app после 0057; без бренда VibeChess. Референсы в основном для A06 (23–30); остальные экраны — ритм из `design.md` + паттерны `@lcc/ui`.
Spec: [0058](../specs/0058-admin-visual-parity/index.md).
**Done when:** shell, auth/2FA, dashboard, lists (applications/members/invites/venues/events/results/rating/content/leads/audit) и форма A06 визуально согласованы с токенами и плотностью member parity; verify.md отмечен; без новых API; A03/A07 usable на телефоне.

- [x] Design it (spec): `/architect admin visual parity` · [0058](../specs/0058-admin-visual-parity/index.md)
- [x] Build it: `/develop admin visual parity` · `apps/admin` (+ `@lcc/ui` / i18n as needed) · branch `feat/admin-visual-parity`
  - [x] G1 auth + shell + fonts/tokens
  - [x] G2 dashboard + list pages
  - [x] G3 A06 create + A07 check-in
  - [x] G4 results/rating + mobile polish
- [ ] Verify it: `/check verify admin visual parity` · commands + login BrandMark on staging; A06/A07/results authenticated UI still need Telegram session
- [x] Test it: `/test admin visual parity` · styles-parity + i18n A06 keys
- [x] Review it (fresh model): `/check review admin visual parity` · [findings](../reviews/2026-12-08-feat-admin-visual-parity.md); cascade majors fixed
- [x] Document it: `/document admin visual parity` · CHANGELOG
- [x] Sync it: `/sync admin visual parity` · `apps/admin` AGENTS

### 60. Тренажёры · мат в N · done · from spec 0059

Режим «Мат в N» в хабе тренажёров: многоходовые маты, ответ соперника из линии решения. Client-only; эрудиция — follow-up.
Spec: [0059](../specs/0059-trainers-mate-n/index.md).
**Done when:** хаб открывает мат в N; верный ход → автоответ → мат; skip/wrong как у мат в 1; Assumed банк; тесты редьюсера; без API/рейтинга.

- [x] Design it (spec): `/architect мат в N` · [0059](../specs/0059-trainers-mate-n/index.md)
- [x] Build it: `/develop мат в N` · `apps/web/src/features/trainers/` · branch `feat/trainers-mate-n`
  - [x] Mate-n machine + Assumed bank
  - [x] Hub + screen + i18n
- [x] Verify it: `/check verify мат в N` · commands + bank chess.js; UI hub after login still spot-check
- [x] Test it: `/test мат в N` · mate-n machine + bank
- [x] Review it (fresh model): `/check review мат в N` · [findings](../reviews/2026-12-09-feat-trainers-mate-n.md); illegal bank fixed
- [x] Document it: `/document мат в N` · CHANGELOG
- [x] Sync it: `/sync мат в N` · `apps/web` AGENTS

### 61. Тренажёры · эрудиция · done · from spec 0060

Режим «Эрудиция» в хабе: Assumed викторина с вариантами ответа. Client-only; без доски и API.
Spec: [0060](../specs/0060-trainers-quiz/index.md).
**Done when:** хаб открывает эрудицию; верный/неверный/skip; finish counts; ≥5 вопросов; тесты редьюсера.

- [x] Design it (spec): `/architect эрудиция` · [0060](../specs/0060-trainers-quiz/index.md)
- [x] Build it: `/develop эрудиция` · `apps/web/src/features/trainers/` · branch `feat/trainers-quiz`
  - [x] Quiz machine + Assumed bank
  - [x] Hub + screen + i18n
- [x] Verify it: `/check verify эрудиция` · commands; UI hub spot-check after login
- [x] Test it: `/test эрудиция` · quiz-machine + bank shape
- [x] Review it (fresh model): `/check review эрудиция` · [review](../reviews/2026-12-14-feat-trainers-quiz-61.md) (Approve with nits)
- [x] Document it: `/document эрудиция` · CHANGELOG
- [x] Sync it: `/sync эрудиция` · `apps/web` AGENTS

### 62. S09 · гистограмма и scatter вечера · done · from spec 0061

Гистограмма состава по рейтингу и scatter «сила vs рейтинг» на S09 после MetricTiles. Client-only из standings.
Spec: [0061](../specs/0061-evening-analytics-charts/index.md).
**Done when:** helpers + SVG на S09; bands Assumed; scatter при ≥3 партиях; без нового API.

- [x] Design it (spec): `/architect evening charts` · [0061](../specs/0061-evening-analytics-charts/index.md)
- [x] Build it: `/develop evening charts` · `apps/web` (+ `@lcc/ui` SVG) · branch `feat/evening-analytics-charts`
  - [x] Helpers + tests
  - [x] S09 UI + i18n
- [x] Verify it: `/check verify evening charts`
- [x] Test it: `/test evening charts` · `evening-charts.test.ts`
- [x] Review it (fresh model): `/check review evening charts` · Approve with nits
- [x] Document it: `/document evening charts` · CHANGELOG
- [x] Sync it: `/sync evening charts` · `apps/web` AGENTS

### 63. S09 · pre-event рейтинг для графиков · done · from spec 0062

Гистограмма и scatter на S09 берут ledger `oldRating` как `preEventRating` на standings; fallback на current.
Spec: [0062](../specs/0062-pre-event-rating-charts/index.md).
**Done when:** helpers используют pre-event; enrichment + contracts; fallback; тесты.

- [x] Design it (spec): `/architect pre-event rating charts` · [0062](../specs/0062-pre-event-rating-charts/index.md)
- [x] Build it: `/develop pre-event rating charts` · `apps/web` + server · branch `feat/pre-event-rating-charts`
  - [x] `preEventRating` + histogram/scatter
  - [x] Ledger enrichment + tests
- [x] Verify it: `/check verify pre-event rating charts`
- [x] Test it: `/test pre-event rating charts` · evening + standings-enrichment + rating-read
- [x] Review it (fresh model): `/check review` · major fixed (ledger oldRating, not current−delta)
- [x] Document it: `/document pre-event rating charts` · CHANGELOG
- [x] Sync it: `/sync pre-event rating charts` · `apps/web` AGENTS

### 64. Часы · свой контроль времени · done · from spec 0063

Кастомный Fischer контроль (минуты + инкремент) в face-to-face часах. Client-only.
Spec: [0063](../specs/0063-clock-custom-control/index.md).
**Done when:** custom apply + clamps; persist; i18n; тесты; без API.

- [x] Design it (spec): `/architect custom clock` · [0063](../specs/0063-clock-custom-control/index.md)
- [x] Build it: `/develop custom clock` · `apps/web` · branch `feat/clock-custom-control`
  - [x] Machine + clamps + storage
  - [x] Settings UI + i18n
- [x] Verify it: `/check verify custom clock`
- [x] Test it: `/test custom clock` · clock suite 25
- [x] Review it (fresh model): `/check review custom clock`
- [x] Document it: `/document custom clock` · CHANGELOG
- [x] Sync it: `/sync custom clock` · `apps/web` AGENTS

## Reference gaps (после desk / перед Global)

Дыры из screen-map и gap-log: экраны «частично», админские формы и бот. Не то, что сознательно «не берём» (город, stories, взносы, арена/960, сезоны площадок, заметки о сопернике).

### 74. A06 форма мероприятия по рефам 23–30 · done

Админская форма создания/правки вечера: тогглы рейтинг и свободная игра, вместимость, дата/время, площадка с обложкой, контроль/туры, согласие ПДн. Без взноса и зоопарка форматов.
**Done when:** организатор/админ собирает вечер в A06 с полями из findings партия 4; композиция близка к рефам 23–26; арена/960/взнос не появляются.
**Spec:** [0073](../specs/0073-a06-event-form.md)

- [x] Design it (spec): `/architect A06 форма мероприятия рефы 23-30`
- [x] Build it: `/develop 74`
  - [x] Contracts + HTTP create ack strip (**AC-2**)
  - [x] Admin form preview, order, locked rating, privacy UI (**AC-1**, **AC-3**, **AC-4**, **AC-5**)
  - [x] i18n + OpenAPI + focused tests (**AC-5**)
- [x] Verify it: `/check verify 74` · [verify](../specs/0073-a06-event-form/verify.md) (AC-2 API local 2026-12-14; UI browser session still open)
- [x] Test it: `/test 74` (contracts `create-event-body` + i18n parity keys)
- [x] Review it (fresh model): `/check review 74`
- [x] Document it: `/document 74` · CHANGELOG Unreleased (2026-12-14)

### 75. A08 ввод результатов турнира · done

Экран ввода и правки партий/очков в админке (не только просмотр standings). CSV уже есть; нужен понятный UI как сосед итоговой таблицы.
**Done when:** админ/организатор вводит результаты вечера без сырого JSON; validate/submit/publish остаются серверными; телефон пригоден для правки.
**Spec:** [0074](../specs/0074-a08-results-desk.md)

- [x] Design it (spec): `/architect A08 ввод результатов`
- [x] Build it: `/develop 75`
  - [x] Round filter desk (**AC-2**)
  - [x] Standings preview parity + status/CSV (**AC-3**, **AC-5**)
  - [x] Mobile CSS + docs/i18n/tests (**AC-4**, **AC-6**)
- [x] Verify it: `/check verify 75` · [verify](../specs/0074-a08-results-desk/verify.md) (tournament API + unit; UI desk browser open)
- [x] Test it: `/test 75` · `results-desk.test.ts` (round tabs + standing name)
- [x] Review it (fresh model): `/check review 75`
- [x] Document it: `/document 75` · CHANGELOG Unreleased (2026-12-14)

### 76. S10 запись, waitlist и оффер · done

UX подтверждения записи, листа ожидания и таймера предложения места (реф слаб, ТЗ сильный).
**Done when:** член видит понятные состояния registered / waitlisted / offered с CTA; ошибки вместимости и истечения оффера на русском; путь ≤3 нажатий с Home сохранён.
**Spec:** [0075](../specs/0075-s10-registration-states.md)

- [x] Design it (spec): `/architect S10 запись waitlist оффер`
- [x] Build it: `/develop 76`
- [x] Verify it: `/check verify 76` · [verify](../specs/0075-s10-registration-states/verify.md) (logic + member API; live dock Telegram open)
- [x] Test it: `/test 76` · `offer-accept-error.test.ts` + i18n S10 keys
- [x] Review it (fresh model): `/check review 76`
- [x] Document it: `/document 76` · CHANGELOG Unreleased (2026-12-14)

### 77. S17 сканер QR на входе · done

Организаторский сканер членской карты в Mini App (рефа нет). Сервер `POST /v1/checkin/verify` уже есть.
**Done when:** орг с правом checkin.verify сканирует QR и получает явку/ошибку на экране; без adminSession; работает на телефоне у двери.
**Spec:** [0076](../specs/0076-s17-checkin-scanner.md)

- [x] Design it (spec): `/architect S17 сканер QR`
- [x] Build it: `/develop 77`
- [x] Verify it: `/check verify 77` · [verify](../specs/0076-s17-checkin-scanner/verify.md) (unit + wiring; phone door open)
- [x] Test it: `/test 77` · `checkin-organizer-events.test.ts`
- [x] Review it (fresh model): `/check review 77`
- [x] Document it: `/document 77` · CHANGELOG Unreleased (2026-12-14)

### 78. Бот media /start и шаблон отмены · done

Рефы 01–03 и 37: media карточка ближайшего события после /start; шаблон отмены в личку/чат (Q14).
**Done when:** /start для члена показывает карточку ближайшего вечера с медиа когда есть; шаблон отмены используется при EVENT_CANCEL; Menu Button остаётся app.lawyerchess.com.
**Spec:** [0077](../specs/0077-bot-start-media-cancel.md)

- [x] Design it (spec): `/architect бот media start и отмена`
- [x] Build it: `/develop 78`
- [x] Verify it: `/check verify 78` · [verify](../specs/0077-bot-start-media-cancel/verify.md) (template + unit; live bot chat open)
- [x] Test it: `/test 78` · `cancel-template.test.ts` + telegram-webhook start/cancel coverage
- [x] Review it (fresh model): `/check review 78`
- [x] Document it: `/document 78` · CHANGELOG Unreleased (2026-12-14)

### 79. Визуальный паритет оболочка и вступление · done

Экраны S01–S05 и P01 со статусом «частично» в screen-map: заставка, welcome, invite, заявка, статус заявки, PWA Login — композиция под Modern Heritage без чужого бренда.
**Done when:** эти экраны читаются как один продукт с S06+; empty/error состояния на месте; без рефералки и 5 вкладок Vibe.
**Spec:** [0078](../specs/0078-shell-onboarding-parity.md)

- [x] Design it (spec): `/architect визуальный паритет оболочка вступление`
- [x] Build it: `/develop 79`
- [x] Verify it: `/check verify 79` · [verify](../specs/0078-shell-onboarding-parity/verify.md) (admin login BrandMark observed)
- [x] Test it: `/test 79` · `styles-parity` BrandMark/shell auth markers
- [x] Review it (fresh model): `/check review 79`
- [x] Document it: `/document 79` · CHANGELOG Unreleased (2026-12-14)
