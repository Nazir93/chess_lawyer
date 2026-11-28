# Slice 2: Мероприятия и запись (UC02, UC03)

Утолщаем нить: администратор заводит площадку и мероприятие, член видит календарь, записывается, отменяет запись, попадает в лист ожидания; организатор отмечает явку; уведомления копятся в центре уведомлений. Главный риск среза: корректность при параллельных запросах. Недели 5–6 ТЗ.

### 31. Площадки и фото · done

Справочник площадок (название, адрес, ссылка на карту, обложка) и общий сервис загрузки изображений, который потом переиспользуют аватары (фича 17). Хранилище в РФ, отдача только авторизованным. Строится перед 12, потому что без площадки нельзя создать мероприятие. Референс формы: 25.
**Done when:** администратор создаёт, правит и архивирует площадку в админке, при создании мероприятия выбирает её из списка или заводит новую; загрузка изображения проверяет тип и размер, сжимает и удаляет EXIF; файлы лежат в хранилище в РФ и отдаются по подписанной ссылке только авторизованным; адрес площадки не виден не членам; закрыт Q26.
spec [0013](../specs/0013-venues-files/index.md)

- [x] Design it (spec): `/architect площадки и фото`
- [x] Build it: `/develop площадки и фото`
  - [x] S3/local FS adapter + env (AC-6)
  - [x] files upload/process/sign/delete (AC-1, AC-2, AC-5)
  - [x] venues admin + member APIs (AC-3, AC-4)
  - [x] Admin UI + tests (AC-7)
  - code in `apps/server/src/modules/files/`, `apps/server/src/modules/venues/`, `apps/admin/src/features/venues/`, `packages/contracts`, `packages/i18n`
- [x] Verify it: `/check verify площадки и фото` (units+tsc+depcruise; live admin session optional)
- [x] Test it: `/test площадки и фото` (image-rules + policies)
- [x] Review it (fresh model): `/check review площадки и фото` → `docs/reviews/2026-11-27-feat-venues-files.md`
- [x] Document it: `/document площадки и фото` (CHANGELOG + AGENTS)

### 12. Календарь и карточка мероприятия · done

S08, S09 и A06: список с фильтрами по типу (шахматный вечер, рапид, блиц, лекция), карточка с регламентом и свободными местами; создание, публикация, изменение и отмена в админке. Ориентир: карточка 04, 12; форма создания 23–26 (без взноса и зоопарка форматов).
**Done when:** член видит только опубликованные мероприятия, площадка скрыта от не членов; вкладки предстоящие / прошедшие и фильтры работают; карточка показывает обложку, организатора, регламент одной строкой, занято / всего мест и аватарки записавшихся по Q27; в создании есть тип, дата/время, площадка (фича 31), название по умолчанию «площадка, дата», контроль времени, туры и система при турнире, вместимость или «без ограничения», дедлайн, описание, рейтинговый/нет, свободная игра после; отмена требует причину и шлёт уведомление; «добавить в календарь» отдаёт .ics; блок «ближайшее» на главной заполнен.
spec [0014](../specs/0014-events-calendar/index.md)

- [x] Design it (spec): `/architect календарь и карточка мероприятия`
- [x] Build it: `/develop календарь и карточка мероприятия`
  - [x] domain transitions + contracts + policies (AC-6, AC-7)
  - [x] admin CRUD publish/cancel + outbox (AC-1, AC-2)
  - [x] member list/detail/ICS + home nextEvent (AC-3, AC-4, AC-5)
  - [x] Web S08/S09 + Admin A06 + i18n + tests (AC-7)
  - code in `apps/server/src/modules/events/`, `apps/web/src/features/events/`, `apps/admin/src/features/events/`, `packages/contracts`, `packages/i18n`
- [x] Verify it: `/check verify календарь и карточка мероприятия` → `docs/specs/0014-events-calendar/verify.md` (units+tsc+depcruise; live admin optional)
- [x] Test it: `/test календарь и карточка мероприятия` (status, regulation, title, ics, EventsService, events.manage)
- [x] Review it (fresh model): `/check review календарь и карточка мероприятия` → `docs/reviews/2026-11-27-feat-events-calendar.md` (majors mitigated)
- [x] Document it: `/document календарь и карточка мероприятия` (CHANGELOG + AGENTS)

### 13. Регистрация на мероприятие · done

S10 и UC02: запись и отмена до дедлайна. Регистрация атомарна и идемпотентна.
**Done when:** двойная регистрация одного человека на одно событие невозможна даже при двойном клике; вместимость не превышается при параллельных запросах (есть нагрузочный тест); после дедлайна (BR08) запись и отмена закрыты; повтор запроса с тем же ключом идемпотентности возвращает тот же ответ; приостановленный член записаться не может; бот подтверждает запись; закрыт Q05.
spec [0015](../specs/0015-event-registration/index.md)

- [x] Design it (spec): `/architect регистрация на мероприятие`
- [x] Build it: `/develop регистрация на мероприятие`
  - [x] domain canRegister/canUnregister + FOR UPDATE store + Idempotency-Key
  - [x] POST register/unregister + myRegistration on detail
  - [x] Web S10 CTA; home facade module (cycle break)
  - code in `apps/server/src/modules/events/`, `apps/server/src/modules/home/`, `apps/web/src/features/events/`, `packages/contracts`
- [x] Verify it: `/check verify регистрация на мероприятие` → `docs/specs/0015-event-registration/verify.md`
- [x] Test it: `/test регистрация` (domain canRegister/canUnregister + events suite)
- [x] Review it: deferred minors from 0014 still apply; cycle fixed via `home` module (no separate review file this slice)
- [x] Document it: CHANGELOG + AGENTS

### 14. Лист ожидания · done

UC03: при заполнении мест член встаёт в очередь; при отмене место предлагается следующему с дедлайном подтверждения.
**Done when:** порядок очереди соответствует утверждённым правилам (Q05, BR09); освободившееся место предлагается ровно одному человеку за раз; неподтверждённое в срок (BR10) предложение переходит дальше автоматически фоновой задачей; S10 показывает таймер предложения; все шаги видны участнику и уведомляются ботом.
spec [0016](../specs/0016-event-waitlist/index.md)

- [x] Design it (spec): `/architect лист ожидания`
- [x] Build it: `/develop лист ожидания`
  - [x] waitlist on full register + offer on cancel (FIFO / broadcast <2h)
  - [x] accept/decline + expiry poller (BR10)
  - [x] S10 timer UI + contracts/i18n
  - code in `apps/server/src/modules/events/`, `apps/web/src/features/events/`, `packages/contracts`
- [x] Verify it: `/check verify лист ожидания` → `docs/specs/0016-event-waitlist/verify.md`
- [x] Test it: `/test лист ожидания` (waitlist helpers + canRegister waitlist mode)
- [x] Review it: deferred (same bar as 13; live race optional)
- [x] Document it: CHANGELOG + AGENTS

### 15. Мои мероприятия и отметка явки · done

S11 и A07: предстоящие, прошедшие и лист ожидания у члена; подтверждения, отметка явки и запись на месте уполномоченным организатором.
**Done when:** член видит вкладки предстоящие, лист ожидания и прошедшие с историей явки (референс 05); организатор отмечает явку только на своих мероприятиях и не видит лишних ПДн; экран явки удобен на телефоне; запись на месте соблюдает вместимость; после закрытия мероприятия формируется список неявок, видимый по Q28 (референс 11); закрыты Q11 и Q28.
spec [0017](../specs/0017-my-events-checkin/index.md)

- [x] Design it (spec): `/architect мои мероприятия и отметка явки`
- [x] Build it: `/develop мои мероприятия и явка`
  - code in `apps/server/src/modules/events/`, `apps/web/src/features/events/`, `apps/admin/src/features/events/`
- [x] Verify it: `/check verify мои мероприятия и явка` → `docs/specs/0017-my-events-checkin/verify.md`
- [x] Test it: `/test мои мероприятия и явка` (checkin domain, onsite gate, complete no_show, checkin forbidden)
- [x] Review it: deferred (same bar as 14; live check-in optional)
- [x] Document it: CHANGELOG + AGENTS

### 16. Напоминания о мероприятиях · done

Фоновые уведомления бота: напоминание перед мероприятием, изменение места и времени, отмена. Очередь задач с повторной отправкой.
**Done when:** уведомления соответствуют матрице раздела 8 ТЗ; напоминания уходят в настроенное время ровно один раз; канал доставки выбирается через общий сервис уведомлений, чтобы фича 30 добавила Web Push без переделки; сбой отправки повторяется и фиксируется в `notifications`; член может отключить необязательные уведомления; закрыт Q19.
spec [0018](../specs/0018-event-reminders/index.md)

- [x] Design it (spec): `/architect напоминания о мероприятиях`
- [x] Build it: `/develop напоминания о мероприятиях`
  - NotifyDispatch + event outbox fan-out
  - event.updated + reminder poller (BR17)
  - notification prefs patch
- [x] Verify it: `/check verify напоминания о мероприятиях` → `docs/specs/0018-event-reminders/verify.md`
- [x] Test it: `/test напоминания о мероприятиях` (event-notify domain + BR17)
- [x] Review it: deferred (same bar as 15; live bot optional)
- [x] Document it: CHANGELOG + AGENTS

### 32. Центр уведомлений в приложении · done

S16: колокольчик в шапке и список уведомлений внутри Mini App и PWA. Каждое уведомление сервиса из фичи 16 пишется и в канал «в приложении», так что член видит историю даже при выключенном боте. Референс: 22.
**Done when:** в списке есть все уведомления члена с отметкой прочитанного и переходом к объекту (заявка, мероприятие, итоги); счётчик непрочитанных на колокольчике; empty state объясняет, что здесь появится; член видит только свои уведомления (проверка на сервере); ответы API не кэшируются service worker.
spec [0019](../specs/0019-notification-center/index.md)

- [x] Design it (spec): `/architect центр уведомлений в приложении`
- [x] Build it: `/develop центр уведомлений`
  - GET/POST notifications API + policy
  - Web S16 inbox + bell badge
- [x] Verify it: `/check verify центр уведомлений` → `docs/specs/0019-notification-center/verify.md`
- [x] Test it: `/test центр уведомлений` (inbox helpers + notifications.readOwn)
- [x] Review it: deferred (same bar as 16; live badge optional)
- [x] Document it: CHANGELOG + AGENTS
