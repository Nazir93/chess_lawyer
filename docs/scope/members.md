# Slice 3: Члены клуба (UC05, UC07)

Профиль с настройками приватности, каталог для членов, членская карта с динамическим QR и её проверка на входе, немедленная блокировка доступа во всех клиентах, Web Push в PWA. Недели 5–7 ТЗ.

### 17. Мой профиль и приватность · done

S15: сводка (аватар, имя, LCC Rating, членство), редактирование, флаги видимости, уведомления, баннер PWA, язык, запрос на удаление данных. Ориентир композиции: референсы 13–21.
**Done when:** член правит только свой профиль (фото через сервис фичи 31 с удалением, о себе, контакты, необязательный внешний рейтинг); профессия по умолчанию видна только администрации; toggle «показывать Telegram» реально скрывает контакт; настройки уведомлений учитываются ботом и push; баннер установки PWA можно скрыть; нет рефералки баллов и нет обязательных даты рождения/пола; запрос на удаление данных по политике; закрыты Q03, Q16.
spec [0020](../specs/0020-my-profile/index.md)

- [x] Design it (spec): `/architect мой профиль и приватность`
- [x] Build it: `/develop мой профиль`
  - profile/settings/avatar APIs → `apps/server/src/modules/profiles/`
  - Web S15 screen → `apps/web/src/features/profile/`
- [x] Verify it: `/check verify мой профиль` → `docs/specs/0020-my-profile/verify.md`
- [x] Test it: `/test мой профиль` (visibility + policies)
- [ ] Review it: `/check review`
- [x] Document it: CHANGELOG + AGENTS

### 18. Каталог членов клуба · done

S14: поиск и фильтр по специализации, доступ открывается из профиля и только действительным членам.
**Done when:** кандидат, посетитель и приостановленный член получают отказ от сервера; скрытые профили не попадают в выдачу и не открываются по прямой ссылке; показываются только поля, разрешённые владельцем.
spec [0021](../specs/0021-members-catalog/index.md)

- [x] Design it (spec): `/architect каталог членов клуба`
- [x] Build it: `/develop каталог членов`
  - catalog list/detail APIs → `apps/server/src/modules/profiles/`
  - Web S14 screen → `apps/web/src/features/catalog/`
- [x] Verify it: `/check verify каталог` → `docs/specs/0021-members-catalog/verify.md`
- [x] Test it: `/test каталог` (catalog-visibility)
- [ ] Review it: `/check review`
- [x] Document it: CHANGELOG + AGENTS

### 19. Членская карта с QR и проверка на входе · done

S07, S17 и UC07: имя, номер, статус и динамический QR в виде подписанного краткосрочного токена без ПДн (BR07); организатор сканирует QR камерой и отмечает явку; проверка только на сервере.
**Done when:** QR обновляется и истекает за 60 секунд и одноразов для отметки явки; в самом QR нет персональных данных; просроченный, повторный или подделанный токен отклоняется сервером; S17 показывает «допущен / не записан / членство приостановлено» и работает только для организатора этого мероприятия; сканер работает в Mini App и PWA.
spec [0022](../specs/0022-membership-card-checkin/index.md)

- [x] Design it (spec): `/architect членская карта с QR и проверка на входе`
- [x] Build it: `/develop членская карта QR`
  - card + checkin/verify APIs → `membership` + `events`
  - Web S07 / S17 → `apps/web/src/features/card/`
- [x] Verify it: `/check verify карта QR` → `docs/specs/0022-membership-card-checkin/verify.md`
- [x] Test it: `/test карта QR` (card-token domain)
- [ ] Review it: `/check review`
- [x] Document it: CHANGELOG + AGENTS

### 20. Приостановка и прекращение членства · done

UC05 и A04: администратор приостанавливает или прекращает членство, сервер немедленно закрывает доступ, бот синхронизирует закрытый чат в пределах своих прав.
**Done when:** после приостановки следующий же запрос к закрытому ресурсу из Mini App, PWA и админки получает отказ, все сессии отозваны, QR карты не проходит; активные регистрации обрабатываются по правилам; доступ в закрытый чат снимается, если бот это может (Q14); действие с основанием в аудите; восстановление членства тоже журналируется.
spec [0023](../specs/0023-membership-suspend/index.md)

- [x] Design it (spec): `/architect приостановка и прекращение членства`
- [x] Build it: `/develop приостановка членства`
  - suspend/terminate/restore APIs → `membership` + `notifications` outbox
  - Admin A04 actions → `apps/admin/src/features/members/`
- [x] Verify it: `/check verify приостановка` → `docs/specs/0023-membership-suspend/verify.md`
- [x] Test it: `/test приостановка` (status transitions)
- [ ] Review it: `/check review`
- [x] Document it: CHANGELOG + AGENTS

### 30. Web Push в PWA · done

P03 и раздел 8 ТЗ: дополнительный канал уведомлений для установленной PWA по стандарту VAPID. Бот остаётся основным каналом.
**Done when:** разрешение запрашивается только после объяснения и по действию пользователя; на iOS запрос появляется только в установленной PWA; события из матрицы уведомлений с отметкой Web Push доставляются один раз; в тексте push нет ПДн; выход и приостановка удаляют подписку; в S15 push и бот настраиваются отдельно; без разрешения всё приходит через бота.
spec [0024](../specs/0024-web-push/index.md)

- [x] Design it (spec): `/architect Web Push в PWA`
- [x] Build it: `/develop Web Push`
  - [x] subscribe APIs + NotifyDispatch push
  - [x] PWA P03 / S15 + SW
        code: `apps/server/src/modules/notifications/` · `apps/web/src/sw.ts` · `apps/web/src/platform/pwa/push.ts`
- [x] Verify it: `/check verify Web Push` → `docs/specs/0024-web-push/verify.md`
- [x] Test it: `/test Web Push` (push-eligibility + platform helper)
- [ ] Review it: `/check review`
- [x] Document it: CHANGELOG + AGENTS
