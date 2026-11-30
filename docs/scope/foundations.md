# Foundations

Фундамент, на котором стоят все срезы. Ни один срез не начинается, пока не готовы 1, 3 и 5. Неделя 1–2 ТЗ.

### 1. Стек и архитектура · done

Выбрать стек целиком (сервер NestJS или FastAPI, клиент React + TypeScript для Mini App и PWA из одной кодовой базы, PostgreSQL в РФ, бот, очередь, хостинг, домены) и развернуть запускаемый каркас, на котором строится срез 1.
**Done when:** стек записан в архитектурной спеке с разделом `## Proposed stack` (закрыты Q08, Q17, Q21), включая объектное хранилище файлов в РФ, очередь фоновых задач, staging/production, наблюдаемость и запас под NFR02/NFR13; граница слоя платформы (Mini App против PWA) определена; модули и направление зависимостей зафиксированы; пустой каркас клиента, API, бота и админки поднимается локально и проходит сборку; секреты только в серверной конфигурации; каркас рассчитан на несколько инстансов API и воркеров без локального состояния сессий.
spec [0001](../specs/0001-stack-and-architecture/index.md) · code in `apps/`, `packages/`, `infra/`

- [x] Decide the stack (spec): `/architect стек и архитектура`
- [x] Scaffold from the decision: `/develop стек и архитектура`
- [x] Verify it: `/check verify стек и архитектура`
- [x] Test it: `/test стек и архитектура`
- [x] Review it (fresh model): `/check review стек и архитектура`
- [x] Document it: `/document стек и архитектура`

### 2. Стандарты кода и инструменты · done

Зафиксировать соглашения и инструменты по реальному каркасу, затем поставить линтер, форматтер, строгие типы, pre-commit и CI.
**Done when:** корневой `AGENTS.md` отражает реальный стек и команды; lint, format, typecheck и тесты проходят в CI.

- [x] Capture conventions + tooling choices: `/audit`
- [x] Install tooling: `/develop tooling`
  - [x] ESLint 9 + Prettier shared in `packages/config`
  - [x] Husky + lint-staged + gitleaks
  - [x] GitHub Actions: lint, typecheck, test, depcruise
  - [x] OpenAPI stub validates in CI (Zod generation still owed for full AC-2)
- [x] OpenAPI from Zod + CI schema diff (AC-2 remainder): `/develop openapi-codegen`
- [x] SOPS + age secrets layout (AC-5 remainder): `/develop sops`
- [x] Verify it: `/check verify стандарты кода и инструменты`
- [x] Test it: `/test стандарты кода и инструменты`
- [x] Review it (fresh model): `/check review стандарты кода и инструменты`
- [x] Document it: `/document стандарты кода и инструменты`

### 3. Модель данных · done

Сущности из раздела 13 ТЗ с ключами, уникальными ограничениями, индексами и миграциями. Самое дорогое для переделки, поэтому до любых срезов.
**Done when:** схема покрывает все сущности ТЗ 1.1 (включая сессии по клиентам, согласия, роли с областью действия, площадки, файлы, предложения мест, подписки push, центр уведомлений с отметкой прочитанного, свободные партии, тай-брейки, ключи идемпотентности) без ломающей миграции в будущих срезах; переходы статусов из ТЗ 3.3 выразимы схемой; уникальность `telegram_id`, членского номера и пары (событие, член) гарантирована БД; результаты и рейтинг версионируются, а не перезаписываются; политика удаления и хранения учтена.
spec [0002](../specs/0002-data-model/index.md) · code in `apps/server/src/db/`

- [x] Design it (spec): `/architect модель данных`
- [x] Build it: `/develop модель данных`
  - [x] Drizzle schema by module + enums §3.3
  - [x] Full tables, FKs, uniques, indexes
  - [x] Seed `business_rules` + apply migration on compose Postgres
  - [x] Tests: uniqueness, append-only, erasure anonymize
- [x] Verify it: `/check verify модель данных`
- [x] Test it: `/test модель данных`
- [x] Review it (fresh model): `/check review модель данных`
- [x] Document it: `/document модель данных`

### 4. Дизайн система и UI основа · done

Визуальный язык Modern Heritage (Emerald, Champagne, Ivory, Graphite) по референсам из `docs/design/references/`, типографика, светлая и тёмная темы, базовые компоненты и системные состояния S16 для Mini App, PWA и админки.
**Done when:** `design.md` описывает цвета (включая семантические, контраст AA), шрифты, отступы, темы и компоненты; готова библиотека компонентов из `docs/design/screen-map.md` (нижняя навигация, карточка мероприятия, строки рейтинга и итоговой таблицы, полоса W/D/L, плитки метрик, ряд аватарок, строки настроек с переключателем, загрузка фото, bottom sheet фильтра); карточки, бейджи статусов, таблицы, модальные подтверждения, скелетоны, ошибка, пустое состояние, нет сети, таймер готовы; области нажатия от 44×44 px, учтены safe area, клавиатура, тема Telegram и тема системы в PWA; строки вынесены в словарь для будущего английского; закрыты Q18, Q23, Q25.
spec [0003](../specs/0003-design-system/index.md) · code in `packages/ui/`, `packages/i18n/`, `apps/web/` (gallery)

- [x] Design it (spec): `/architect дизайн система и UI основа`
- [x] Build it: `/develop дизайн система и UI основа`
  - [x] design.md + theme.css / токены / шрифты (AC-1…3)
  - [x] ThemeRoot на `<html>` + platform theme/online (AC-4, AC-7)
  - [x] i18n `t`/formatters + примитивы + BrandMark/TabBar (AC-5, AC-8)
  - [x] Клубные shells, скелетоны, S16, TimerBar/FilterSheet (AC-5…7)
  - [x] `/__gallery` + Vitest contrast/fonts + ESLint hex (AC-9, AC-10)
- [x] Verify it: `/check verify дизайн система и UI основа`
- [x] Test it: `/test дизайн система и UI основа`
- [x] Review it (fresh model): `/check review дизайн система и UI основа`
- [x] Document it: `/document дизайн система и UI основа`

### 5. Доступ, роли и защита ПДн · done

Сквозная модель безопасности: роли, матрица прав и жизненные циклы из раздела 3, серверный RBAC на каждую закрытую операцию, журнал аудита, хранение секретов, ограничение частоты, согласия и минимизация ПДн по 152-ФЗ.
**Done when:** матрица прав ТЗ 3.2 реализована на сервере и покрыта тестами, а не скрытием кнопок; права организатора ограничены его мероприятиями; отклонённый, приостановленный и прекращённый пользователь не получает закрытые данные; rate limit на вход, приглашения и запись; критические действия пишутся в `audit_logs`; согласия и политика обработки отображаются и сохраняются; чек-лист OWASP ASVS L2 для API и админки заведён; ответы на Q01, Q11, Q24 записаны.
spec [0004](../specs/0004-access-rbac-privacy/index.md) · code in `apps/server/src/modules/{access,auth,audit,profiles}/`, `docs/security/asvs-l2.md`

- [x] Design it (spec): `/architect доступ, роли и защита ПДн`
- [x] Build it: `/develop доступ, роли и защита ПДн`
  - [x] Principal + matrix policies + default-deny (AC-1, AC-2, AC-9)
  - [x] Sessions revoke + Valkey fail-counters/throttler (AC-3, AC-4)
  - [x] Audit writer/read + consents/privacy docs + Q01 gate (AC-5, AC-6)
  - [x] Erasure stub + ASVS checklist + dev issuer/probes (AC-7, AC-8, AC-9)
- [x] Verify it: `/check verify доступ, роли и защита ПДн`
- [x] Test it: `/test доступ, роли и защита ПДн`
- [x] Review it (fresh model): `/check review доступ, роли и защита ПДн`
- [x] Document it: `/document доступ, роли и защита ПДн`
