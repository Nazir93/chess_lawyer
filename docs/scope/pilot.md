# Pilot: приёмка на стенде

Недели 10–12 ТЗ: пилот с реальными (или согласованными) членами, заполненные чек листы, акт. Код MVP закрыт фичами 1–28; здесь evidence, закрытие customer blockers и один срез admin desk для вечера клуба.

### 34. Пилот и приёмка на стенде · in-progress

Закрыть go-live blockers handoff и довести приёмку до акта: ответы Q01/Q33, домены/провайдер Q17/Q21, независимый dry-run, device matrix, k6 на staging, журнал дефектов без critical/high.
**Done when:** независимый исполнитель поднял систему по `docs/handoff/` (AC-1); `docs/acceptance/*` заполнены на staging; client-matrix и load-results имеют evidence; Q01 ФИО + Q33 ассеты закрыты; VPS/домен сняты с `TODO(customer)`; critical/high дефекты закрыты; акт можно подписывать (вне репозитория). Staging sslip + iOS + k6 NFR02 (2026-12-06); API re-smoke 20/20 incl. offer expiry→next (2026-12-10); Q01 ФИО закрыт. Parked для акта: Q33, боевой домен/S3, device Android/Desktop/PWA, bot Telegram observe.
spec [0033](../specs/0033-pilot-acceptance/index.md) · code in `.github/workflows/`, `docs/handoff/`, `docs/acceptance/`, `docs/ops/`

- [x] Design it (spec): `/architect пилот и приёмка`
- [x] Build it: `/develop пилот и приёмка`
  - [x] CI handoff:hygiene → AC-5
  - [x] Go-live / dry-run / fill guides → AC-1, AC-4
  - [x] Acceptance/ops procedure (no fake numbers) → AC-2, AC-3, AC-6
- [x] Verify it: `/check verify пилот и приёмка` → [verify](../specs/0033-pilot-acceptance/verify.md) (AC-1 pass; AC-2…4 parked до данных заказчика)
- [x] Test it: `/test пилот и приёмка` · `pilot-acceptance.test.ts` + seed guards + cookie local HTTP
- [x] Review it (fresh model): `/check review` → [review](../reviews/2026-11-29-feat-pilot-acceptance.md); majors fixed (CARD_QR / SESSION_COOKIE_SECURE / DEV_SESSION local-only / Caddy deny)
- [x] Document it: `/document changelog` (feature 34 + local auth / CI fixes in Unreleased)

### 73. Admin desk for pilot evenings · done

Один сквозной срез админки под вечер клуба и ежедневку пилота: явка, досье члена, инвайты/лиды, человеческие формы BR и поиск вместо сырых UUID, рейтинг-лист и рассылки, erasure/аудит/URL. Схлопывает долг Assumed спек 0066–0071 в одну GA спеку; без новых микро Assumed файлов.
**Done when:** администратор ведёт вечер без сырых UUID/JSON; явка с контактами в рамках 152-ФЗ; площадки с превью обложки; приглашения с копированием в сессии и отзывом; досье и поиск членов достаточны для пилота; рейтинг-лист и тест рассылки работают; URL разделов и RU статусы на месте; Assumed 0066–0071 supersede одной спекой; swiss pairing, взносы/заметки schema и сегменты рассылки либо явно в AC этой спеки, либо остаются в Deferred.
spec [0072](../specs/0072-admin-desk-for-pilot/index.md)

- [x] Design it (spec): `/architect admin desk for pilot evenings`
- [x] Build it: `/develop admin desk for pilot evenings`
  - [x] Desk contacts + CSV + waitlist read-only → AC-1, AC-2
  - [x] Members dossier hash route + compose (no notes/dues) → AC-3
  - [x] Invites/leads copy map + revoke; human forms → AC-4, AC-5
  - [x] Rating, broadcast test, duplicate, covers, shell/audit/erasure → AC-6, AC-7
        code in `apps/admin/src/features/` (desk + `invite-links-storage.ts`, `shell/admin-location.ts`)
- [x] Verify it: `/check verify admin desk for pilot evenings` → [verify](../specs/0072-admin-desk-for-pilot/verify.md) (**PASS** local UI 2026-12-13; staging MFA still unclicked)
- [x] Test it: `/test admin desk for pilot evenings` · `invite-links-storage`, `admin-location`, `audit-labels` (incl. AUDIT_READ), catalog-visibility AC-2, broadcast consumer `onlyUserIds` AC-6; `pnpm --filter @lcc/admin test`
- [x] Review it (fresh model): `/check review` → [r1](../reviews/2026-12-13-feat-admin-daily-ops.md) [r2](../reviews/2026-12-13-feat-admin-daily-ops-r2.md) [r3](../reviews/2026-12-13-feat-admin-daily-ops-r3.md); r3 initData denylist patched, BR schemas still duplicated
- [x] Document it: `/document changelog` (feature 73 Unreleased)

### 80. Admin desk QA polish · done

Закрыть оставшийся шум админки без новых доменных таблиц: журнал с именами и RU подписями сущностей, автозагрузка без «Применить», человеческие тексты в настройках и шаблонах, отступ между кнопками рассылки. Чистка seed на staging относится к фиче 34 (чеклист `pre-launch-cleanup.md`).
**Done when:** в журнале видны отображаемые имена (или LCC номер), а не только 8 знаков UUID; типы сущностей по-русски; список аудита загружается при открытии; подписи BR/шаблонов/settings без «фича 27» и сырых ключей как единственной подписи; кнопки теста и рассылки визуально разделены.
spec [0079](../specs/0079-admin-desk-qa-polish.md)

- [x] Design it (spec): `/architect admin desk QA polish`
- [x] Build it: `/develop admin desk QA polish`
  - [x] Audit actorLabel + entity RU labels → AC-1, AC-2
  - [x] Journal load/empty UX → AC-3
  - [x] Settings/templates copy + broadcast spacing → AC-4, AC-5
- [x] Verify it: `/check verify admin desk QA polish` → [verify](../specs/0079-admin-desk-qa-polish/verify.md) (**PASS** local 2026-12-17)
- [x] Test it: `/test admin desk QA polish` · `actor-label` / `merge-actor-labels` / `audit-labels` / `template-titles`
- [x] Review it (fresh model): `/check review` → [review](../reviews/2026-12-17-feat-admin-desk-qa-polish-0079.md) (Changes requested → journal UX + label merge tests + cleanup SQL guard)
- [x] Document it: `/document changelog`

### 81. Media on events and announcements · done

Поля загрузки обложки у мероприятия (поверх или вместо наследования с площадки) и изображения у объявления, в лимитах модуля files.
**Done when:** в A06 и A10 есть загрузка картинки; превью в админке; в Mini App карточка события показывает обложку события, если задана, иначе обложку площадки (как S08).
spec [0080](../specs/0080-event-announcement-media.md)

- [x] Design it (spec): `/architect media on events and announcements`
- [x] Build it: `/develop media on events and announcements`
  - [x] Migration + contracts → AC-1, AC-2, AC-3
  - [x] Events coalesce + announcements API → AC-4, AC-5, AC-6
  - [x] Admin upload UI → AC-2, AC-3
        code in `apps/server` (events/content/files), `packages/contracts`, `apps/admin` (EventsPage/ContentPage), `apps/web` (event cover coalesce)
- [x] Verify it: `/check verify media on events and announcements` → [verify](../specs/0080-event-announcement-media/verify.md) (**PASS** local API + schema + UI surfaces 2026-12-17)
- [x] Test it: `/test media on events and announcements` · `event-cover` / `files.service.assert-venue` / `content.service` / `events.service` / `create-event-body` / `announcement-body`
- [x] Review it (fresh model): `/check review` → [review](../reviews/2026-12-17-feat-event-announcement-media-0080.md) (Changes requested → verify honesty + patch tests + member detail contract)
- [x] Document it: `/document changelog`

### 82. Desk extras (waitlist, metro, notes) · done

То, что 0072 оставила Deferred: ручной вывод из листа ожидания, поле метро у площадки, заметки в досье члена. Взносы в пилот не входят (ТЗ A06 без взноса).
**Done when:** по принятым в спеке решениям: либо promote API с аудитом и инвариантами 0016, либо явное «остаётся только FIFO»; метро сохраняется и показывается; заметки админа (если in scope) пишутся только сервером с RBAC и минимизацией ПДн.
Needs spec: yes
spec: [docs/specs/0081-desk-extras-waitlist-metro-notes.md](../specs/0081-desk-extras-waitlist-metro-notes.md)

- [x] Design it (spec): `/architect desk extras waitlist metro notes`
- [x] Build it: `/develop desk extras waitlist metro notes`
  - [x] Migration metro + admin_note → AC-3, AC-4
  - [x] Promote API + CheckinPanel → AC-1, AC-2, AC-5
  - [x] Venue metro + member note UI → AC-3, AC-4
- [x] Verify it: `/check verify desk extras` → [verify](../specs/0081-desk-extras-waitlist-metro-notes/verify.md) (**PASS** staging API + local UI 2026-12-17)
- [x] Test it: `/test desk extras` · `desk-extras.test.ts` (contracts AC-1/3/4) + `registration.test.ts` promote gate AC-1/5
- [x] Review it (fresh model): `/check review` → [review](../reviews/2026-12-17-feat-desk-extras-0081.md) (Blocked → promote fixes applied: reserved offers, offered promote, two-phase renumber, event status gate)
- [x] Document it: `/document changelog`
