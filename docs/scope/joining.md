# Slice 1: Вступление по приглашению (UC01)

Первая сквозная нить, она же walking skeleton: администратор выдаёт приглашение, кандидат входит через Telegram, подаёт заявку, администратор одобряет, член получает номер и видит главную. Сначала нить проходит через Mini App (фича 6), затем тем же путём через PWA (фича 29). Реальная БД, реальная проверка подписи Telegram, реальная админка с 2FA, только узко. Контрольная точка ТЗ: «путь от приглашения до одобрения проходит в обоих клиентах», недели 3–4.

### 6. Вход в Mini App · done

Экраны S01 и S02 внутри Telegram: заставка, серверная проверка подписанного initData и свежести `auth_date` (BR04), серверная сессия клиента `miniapp` (BR05), экран «доступ ограничен» для посетителя.
**Done when:** `POST /v1/auth/telegram/miniapp` принимает только подлинный и свежий initData и отклоняет повтор; `initDataUnsafe` нигде не считается доказательством личности; посетитель видит S02 без каталога участников; нет сети и ошибка показываются как состояния S16.
spec [0005](../specs/0005-miniapp-auth/index.md)

- [x] Design it (spec): `/architect вход в Mini App`
- [x] Build it: `/develop вход в Mini App`
  - [x] verifyInitData + Valkey replay + BR04 (AC-1, AC-2, AC-7)
  - [x] POST miniapp / logout / upsert / contracts (AC-3, AC-6)
  - [x] Web S01/S02 + platform getInitData (AC-4)
  - [x] Throttle, CSP note, cookie probe checklist (AC-5, AC-6)
  - code in `apps/server/src/modules/auth/`, `apps/web/src/features/auth/`, `apps/web/src/platform/`
- [x] Verify it: `/check verify вход в Mini App`
- [x] Test it: `/test вход в Mini App`
- [x] Review it (fresh model): `/check review вход в Mini App`
- [x] Document it: `/document вход в Mini App`

### 29. PWA: вход через Telegram Login и установка · done

UC06, P01, P02, P04 и раздел 11 ТЗ: та же кодовая база вне Telegram, вход официальным Telegram Login в тот же аккаунт, манифест, service worker только для оболочки, экран установки по референсам 15–16, офлайн экран.
**Done when:** `POST /v1/auth/telegram/login` проверяет подпись и свежесть данных Telegram Login и находит тот же аккаунт по `telegram_id`; член видит в PWA то же, что в Mini App; закрытые ответы API не кэшируются; сессия только в `HttpOnly` cookie; выход очищает кэш; на iOS есть пошаговый гайд Safari + «Открыть в браузере» + «Скопировать адрес» и fallback если открылось внутри Telegram; на Android/desktop — системная установка; Lighthouse installability пройден; `noindex`; закрыт Q21.
spec [0006](../specs/0006-pwa-auth-install/index.md)

- [x] Design it (spec): `/architect PWA: вход и установка`
- [x] Build it: `/develop PWA: вход и установка`
  - [x] verifyTelegramLogin + Valkey replay (AC-1, AC-2, AC-8)
  - [x] POST login / contracts / client=pwa (AC-3)
  - [x] Web P01 + AuthBootstrap PWA branch (AC-4)
  - [x] vite-plugin-pwa shell + P02 + P04 + logout caches (AC-5, AC-6, AC-7)
  - code in `apps/server/src/modules/auth/`, `apps/web/src/features/auth/`, `apps/web/src/platform/pwa/`, `apps/web/vite.config.ts`
- [x] Verify it: `/check verify PWA: вход и установка`
- [x] Test it: `/test PWA: вход и установка`
- [x] Review it (fresh model): `/check review PWA: вход и установка`
- [x] Document it: `/document PWA: вход и установка`

### 7. Вход администратора и каркас админки · done

A01: отдельный маршрут или домен админки, вход администратора с обязательным вторым фактором, каркас навигации, в который потом встают разделы A02–A11.
**Done when:** без второго фактора в админку не попасть; права проверяются сервером на каждом `/admin/*`; перебор кодов ограничен; вход и выход пишутся в аудит; закрыт Q09.
spec [0007](../specs/0007-admin-auth-shell/index.md)

- [x] Design it (spec): `/architect вход администратора и каркас админки`
- [x] Build it: `/develop вход администратора и каркас админки`
  - [x] TOTP + backup + encrypt (AC-2, AC-8)
  - [x] Dual cookie admin BR06 + auth HTTP (AC-1, AC-3, AC-5, AC-7)
  - [x] SessionAuthProvider admin cookie + probe (AC-4)
  - [x] Admin SPA login / MFA / shell (AC-6)
  - code in `apps/server/src/modules/auth/`, `apps/server/src/modules/admin/`, `apps/admin/src/features/`, `packages/contracts`, `packages/i18n`
- [x] Verify it: `/check verify вход администратора`
- [x] Test it: `/test вход администратора` (domain + live HTTP suite)
- [x] Review it (fresh model): `/check review вход администратора` → `docs/reviews/2026-11-26-feat-admin-auth-shell.md` (majors addressed)
- [x] Document it: `/document вход администратора` (CHANGELOG + AGENTS sync)

### 8. Приглашения · done

S03 и A05: выдача, погашение, срок действия, лимит использований, отзыв и журнал. Код хранится только хэшем.
**Done when:** приглашение по глубокой ссылке (в Mini App и в PWA) или коду активируется только в пределах срока и лимита (BR01, BR02); две одновременные активации последнего использования не проходят обе; повтор, отозванный и истёкший код дают понятный экран ошибки; перебор ограничен (BR03); каждое погашение в журнале; закрыт Q12.
spec [0008](../specs/0008-invites/index.md)

- [x] Design it (spec): `/architect приглашения`
- [x] Build it: `/develop приглашения`
  - [x] Domain hash/status + atomic redeem (AC-4, AC-5, AC-8)
  - [x] Admin issue/list/revoke + audit (AC-1, AC-2)
  - [x] Redeem HTTP + BR03 + concurrency (AC-3, AC-5, AC-6)
  - [x] Web S03 + Admin A05 (AC-7)
  - code in `apps/server/src/modules/invites/`, `apps/web/src/features/invites/`, `apps/admin/src/features/invites/`, `packages/contracts`, `packages/i18n`
- [x] Verify it: `/check verify приглашения` (API/unit green after invite.redeemed outbox; Manual UI still needs Telegram Login domain)
- [x] Test it: `/test приглашения`
- [x] Review it (fresh model): `/check review приглашения` → `docs/reviews/2026-11-27-feat-invites.md`
- [x] Document it: `/document приглашения` (CHANGELOG + AGENTS sync)

### 9. Заявка кандидата и решение · done

S04, S05 и A03: форма заявки с согласиями, статусы «на рассмотрении / требуется уточнение / одобрена / отклонена», запрос уточнений и решение администратора с журналом оснований.
**Done when:** переходы статусов заявки соответствуют ТЗ 3.3, включая черновик и отзыв; согласия сохраняются с версией документа; кандидат подаёт и правит заявку до решения; администратор фильтрует, запрашивает уточнение, одобряет или отклоняет с основанием; кандидат видит статус и сообщения администрации, но не внутренние оценки; лишние ПДн не собираются; закрыт Q02.
spec [0009](../specs/0009-candidate-application/index.md)

- [x] Design it (spec): `/architect заявка кандидата и решение`
- [x] Build it: `/develop заявка кандидата и решение`
  - [x] Domain transitions + validation (AC-2, AC-4, AC-9)
  - [x] Invites/profiles public APIs + principal approved-as-candidate (AC-1, AC-3, AC-7)
  - [x] Applications HTTP + outbox + audit (AC-1–AC-8)
  - [x] Web S04/S05 + Admin A03 (AC-5, AC-6, AC-9)
  - code in `apps/server/src/modules/applications/`, `apps/web/src/features/application/`, `apps/admin/src/features/applications/`, `packages/contracts`, `packages/i18n`
- [x] Verify it: `/check verify заявка кандидата и решение` (API probe AC-1..AC-8; UI manual optional)
- [x] Test it: `/test заявка кандидата и решение` (domain + service + live HTTP)
- [x] Review it (fresh model): `/check review заявка кандидата и решение` → `docs/reviews/2026-11-27-feat-applications.md` (majors addressed)
- [x] Document it: `/document заявка кандидата и решение` (CHANGELOG + AGENTS sync)

### 10. Членство и главная · done

При одобрении создаётся членство с уникальным номером; S06 в минимальном виде (приветствие и статус), базовая карточка участника в A04.
**Done when:** одобрение атомарно выдаёт уникальный членский номер (BR13) и открывает закрытый доступ в обоих клиентах; главная показывает имя, номер и статус (почётное членство отображается поверх роли); есть нижняя навигация и шапка с колокольчиком (референсы 04, 13); блоки «ближайшее мероприятие», «мой рейтинг», «недавние итоги» и «объявления» показаны как пустые состояния и заполняются фичами 12, 23 и 25; закрыт Q13.
spec [0010](../specs/0010-membership-home/index.md)

- [x] Design it (spec): `/architect членство и главная`
- [x] Build it: `/develop членство и главная`
  - [x] Domain number + grantOnApprove + profile seed (AC-1, AC-3, AC-4)
  - [x] Wire approve txn + GET /home + MeResponse (AC-1, AC-2, AC-5)
  - [x] Admin A04 members API + UI (AC-7)
  - [x] Web S06 shell + nav + S05 CTA (AC-6, AC-8)
  - code in `apps/server/src/modules/membership/`, `apps/web/src/features/home/`, `apps/admin/src/features/members/`, `packages/contracts`, `packages/i18n`
- [x] Verify it: `/check verify членство и главная` (API live: approve→member+LCC number+home+admin members; UI manual optional)
- [x] Test it: `/test членство и главная` (membership service unit + live approve→member)
- [x] Review it (fresh model): `/check review членство и главная` → `docs/reviews/2026-11-27-feat-membership-home.md` (majors addressed)
- [x] Document it: `/document членство и главная` (CHANGELOG + AGENTS sync)

### 11. Бот: запуск и уведомления о заявке · done

Команды `/start` и `/help`, кнопка запуска Mini App, webhook с проверкой источника и дедупликацией, первые уведомления: заявка принята, нужно уточнение, одобрена, отклонена.
**Done when:** webhook принимает только запросы Telegram по секретному заголовку и не обрабатывает обновление дважды; у бота настроены Menu Button «Открыть приложение», описание и карточка «Что умеет этот бот?» в стиле закрытого клуба (референсы 01–02); ответ на `/start` зависит от статуса: посетитель узнаёт, как получить приглашение, кандидат видит статус заявки, член получает кнопку приложения (референс 03); кандидат получает уведомление о каждой смене статуса заявки; токен бота не попадает в клиент, репозиторий и логи; статус доставки пишется в `notifications`.
spec [0011](../specs/0011-bot-application-notifications/index.md)

- [x] Design it (spec): `/architect бот: запуск и уведомления о заявке`
- [x] Build it: `/develop бот: запуск и уведомления о заявке`
  - [x] Auth claimTelegramUpdate + env + 0001 map (AC-1, AC-7)
  - [x] TelegramBotClient + webhook /start /help (AC-1–AC-3, AC-6)
  - [x] Worker outbox → notifications bot+in_app (AC-4, AC-5)
  - [x] Boot setup + i18n + tests (AC-3, AC-7)
  - code in `apps/server/src/modules/notifications/`, `apps/server/src/modules/auth/`, `packages/i18n`
- [x] Verify it: `/check verify бот: запуск и уведомления о заявке` (webhook 401 without secret; unit tests green; full Telegram e2e needs WEBHOOK_URL)
- [x] Test it: `/test бот: запуск и уведомления о заявке` (bot-copy + webhook unit)
- [x] Review it (fresh model): `/check review бот: запуск и уведомления о заявке` → `docs/reviews/2026-11-27-feat-bot-notifications.md`
- [x] Document it: `/document бот: запуск и уведомления о заявке` (CHANGELOG + AGENTS)

### 33. Публичный сайт клуба · done

ТЗ 5.2 (W01–W03), A12, BR15–BR16: статический лендинг на корневом домене для поиска и заявок интереса, форма с согласием и защитой от спама, раздел заявок интереса в админке с кнопкой «выдать приглашение», уведомление администраторам в бот. Начало пути UC01: заявка интереса → приглашение (фича 8).
**Done when:** главная и документы отдаются готовым HTML без JavaScript; есть `title`, `description`, `canonical`, Open Graph, JSON-LD, `robots.txt` с `Clean-param`, `sitemap.xml`; `app.` и `admin.` отдают `noindex`; `POST /v1/public/leads` принимает заявку только с согласием и капчей, соблюдает BR16 и отвечает одинаково на новую и повторную; администратор видит заявку в A12, меняет статус и выдаёт именное приглашение одной кнопкой; уведомление в бот без ПДн; заявки удаляются по BR15; Метрика грузится только после согласия на cookie; Lighthouse по NFR15; закрыт Q33 (или сайт закрыт от индекса до ответа).
spec [0012](../specs/0012-public-site-leads/index.md)

- [x] Design it (spec): `/architect публичный сайт клуба`
- [x] Build it: `/develop публичный сайт клуба`
  - [x] Access policy + contracts + audit (AC-5, AC-9)
  - [x] leads domain/store/service + public/admin API + redeem outbox (AC-3, AC-4, AC-6, AC-7)
  - [x] Worker notify + BR15 purge (AC-7)
  - [x] Astro W01–W03 + SEO gates + form + cookie/Metrika (AC-1, AC-2, AC-8)
  - [x] Admin A12 UI + tests (AC-5, AC-6, AC-9)
  - code in `apps/site/`, `apps/server/src/modules/leads/`, `apps/admin/src/features/leads/`, `packages/contracts`, `packages/i18n`
- [x] Verify it: `/check verify публичный сайт клуба` (site HTML+noindex; live POST 202 create/upsert; Origin/captcha reject; Lighthouse optional)
- [x] Test it: `/test публичный сайт клуба` (contact/status/service/policy units)
- [x] Review it (fresh model): `/check review публичный сайт клуба` → `docs/reviews/2026-11-27-feat-public-site-leads.md`
- [x] Document it: `/document публичный сайт клуба` (CHANGELOG + AGENTS)
