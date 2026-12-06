# Slice 5: Администрирование, эксплуатация и приёмка

Оставшиеся разделы админки, нефункциональные требования раздела 16 и передача заказчику по разделу 21. Неделя 9 (админка целиком, QA, безопасность) и недели 10–12 (резерв, пилот, приёмка).

### 24. Дашборд администратора · done

A02: число членов, заявки на рассмотрении, ближайшие мероприятия, регистрации и предстоящие действия.
**Done when:** администратор с первого экрана видит, что требует его действий; цифры совпадают с данными разделов; организатор видит только своё.
spec [0028](../specs/0028-admin-dashboard/index.md)

- [x] Design it (spec): `/architect дашборд администратора`
- [x] Build it: `/develop дашборд администратора`
  - [x] BR18 + contracts + OpenAPI + 0001 map → AC-1, AC-5
  - [x] Policy/session + facade `GET /v1/admin/dashboard` → AC-1…AC-5
  - [x] Admin UI A02 + i18n → AC-6
  - [x] Tests stale/organizer/503 → AC-2, AC-4, AC-5
- [x] Verify it: `/check verify дашборд администратора` _(API AC-1…5 + organizer logout; AC-6 Telegram Login needs `VITE_TELEGRAM_BOT_USERNAME`)_
- [x] Test it: `/test дашборд администратора`
- [x] Review it (fresh model): `/check review` → [review](../reviews/2026-11-28-feat-admin-dashboard.md); blockers fixed
- [x] Document it: `/document changelog`

### 25. Объявления и шаблоны сообщений · done

A10: клубные объявления на главной S06, шаблоны сообщений бота, ручная рассылка только по допустимым основаниям.
**Done when:** администратор публикует объявление и оно появляется на главной и в центре уведомлений; есть шаблон анонса мероприятия (фото площадки, место, дата, формат, контроль времени, кнопка записи, референс 03) и шаблон отмены (референс 37, отправка в клубный чат по Q14); шаблоны уведомлений редактируются без разработчика; ручная рассылка требует основания и пишется в аудит; учтены отказы от уведомлений.
spec [0029](../specs/0029-announcements-templates/index.md) · code in `apps/server/src/modules/content`, `apps/server/src/modules/notifications`, `apps/admin/src/features/content`, `apps/web/src/features/home`

- [x] Design it (spec): `/architect объявления и шаблоны сообщений`
- [x] Build it: `/develop объявления и шаблоны сообщений`
  - [x] Migration + templates registry/seed → AC-1, AC-4
  - [x] Content announcements + home/feed + outbox → AC-1, AC-2, AC-3
  - [x] Notifications templates/broadcast/consumers + matrix → AC-3, AC-4, AC-5
  - [x] Admin A10 + Web S06/feed/detail + OpenAPI → AC-6
  - [x] Tests visibility/matrix/idempotency → AC-2…AC-5
- [x] Verify it: `/check verify объявления и шаблоны сообщений` _(API AC-1…5 + organizer 403; UI A10/S06 needs Telegram Login / Vite; suspend-before-consume not exercised; broadcast invalid body returns 400 not 422)_
- [x] Test it: `/test объявления и шаблоны сообщений`
- [x] Review it (fresh model): `/check review объявления и шаблоны сообщений` → [review](../reviews/2026-11-28-feat-announcements-templates.md); blockers fixed
- [x] Document it: `/document changelog`

### 26. Аудит, настройки и экспорт · done

A11 и экспорт из A04: просмотр журнала критических действий, уровни доступа администраторов, параметры хранения и резервного копирования, ограниченный экспорт данных.
**Done when:** суперадминистратор видит и фильтрует журнал аудита, который нельзя править; назначает роли администраторов; экспорт отдаёт только разрешённые поля и сам журналируется; сроки хранения применяются; закрыты Q16, Q20.
spec [0030](../specs/0030-audit-settings-export/index.md) · code in `apps/server/src/modules/{audit,settings,access,profiles,membership,admin}`, `apps/admin/src/features/{audit,settings,members}`

- [x] Design it (spec): `/architect аудит, настройки и экспорт`
- [x] Build it: `/develop аудит, настройки и экспорт`
  - [x] Contracts + erasure.fulfill + status_changed_at + 0001 map → AC-1…6
  - [x] Audit harden + A11 Journal → AC-1, AC-6
  - [x] Global roles API/UI + last-superadmin lock → AC-2, AC-6
  - [x] Settings list/PATCH + BR14 wire + Settings tab → AC-3, AC-6
  - [x] Admin CSV export facade + A04 button → AC-4
  - [x] Erasure fulfill + Erasure tab + tests → AC-5
- [x] Verify it: `/check verify аудит, настройки и экспорт`
- [x] Test it: `/test аудит, настройки и экспорт`
- [x] Review it (fresh model): `/check review аудит, настройки и экспорт`
- [x] Document it: `/document аудит, настройки и экспорт`

### 27. Эксплуатация: резервные копии, мониторинг, нагрузка · done

Ежедневные резервные копии с проверкой восстановления, мониторинг и ошибки, TLS, нагрузочная проверка, тестовый стенд.
**Done when:** восстановление из копии проверено и описано; нагрузочный стенд подтверждает NFR02 и NFR13 (включая пик записи на одно мероприятие); ошибки и недоступность видны в мониторинге с алертами; staging совпадает с production по способу деплоя (NFR11); отказ одного инстанса не роняет вход и запись (NFR12); доступы к инфраструктуре у заказчика по минимальным правам (NFR14); ручная проверка на Telegram iOS, Android, Desktop и на установленной PWA iOS и Android задокументирована; восстановление укладывается в NFR07.
spec [0031](../specs/0031-ops-backups-monitoring/index.md) · code in `infra/`, `docs/ops/`, thin `apps/server` observability

- [x] Design it (spec): `/architect эксплуатация`
- [x] Build it: `/develop эксплуатация`
  - [x] Request id + log redaction + SIGTERM drain → AC-2, AC-3
  - [x] Compose staging/production + Caddy healthz + GlitchTip isolated → AC-2, AC-3, AC-6
  - [x] WAL-G Postgres image + restore/MinIO smoke + age gate → AC-1
  - [x] deploy/migrate + secrets/access docs + CI digest stub → AC-4
  - [x] Uptime pushes + k6 + chaos-api + client-matrix → AC-2, AC-3, AC-5, AC-7
- [x] Verify it: `/check verify эксплуатация`
- [x] Test it: `/test эксплуатация`
- [x] Review it (fresh model): `/check review эксплуатация` (blockers fixed 2026-11-28)
- [x] Document it: `/document эксплуатация`

### 28. Передача заказчику · done

Раздел 21 ТЗ: OpenAPI спецификация, схема БД и миграции, инструкции запуска, развёртывания и администратора, перечень сторонних сервисов и лицензий, чек листы приёмки.
**Done when:** заказчик по инструкции поднимает систему с нуля; демо и тестовые данные вымышленные, в репозитории и сборках нет имён и фото людей со скриншотов референса; OpenAPI совпадает с реальным API; чек листы приёмки покрывают раздел 17 ТЗ и все AC сценариев UC01–UC07; критические и высокие дефекты закрыты до подписания акта.
spec [0032](../specs/0032-customer-handoff/index.md) · code in `docs/handoff/`, `docs/acceptance/`, thin `apps/server` demo seed

- [x] Design it (spec): `/architect передача заказчику`
- [x] Build it: `/develop передача заказчику`
  - [x] Handoff pack + design page → AC-1, AC-6
  - [x] Schema/OpenAPI + demo seed → AC-2, AC-3, AC-7
  - [x] Third parties + licenses → AC-4
  - [x] Acceptance UC/QA/defects → AC-5
- [x] Verify it: `/check verify передача заказчику`
- [x] Test it: `/test передача заказчику`
- [x] Review it (fresh model): `/check review передача заказчику` (H1–H3 fixed 2026-11-28)
- [x] Document it: `/document передача заказчику`
