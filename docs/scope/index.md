# Scope: Lawyer Chess Club

Один шахматный клуб юристов (не сеть клубов): Telegram Mini App и PWA, бот, админка. MVP и пилот: закрытый клуб Москвы, приглашения, русский UI, данные в РФ, ориентир до ~1 000. **Этап Global (после пилота):** тот же клуб открыт для людей со всего мира, ориентир до **1 000 000**, ПДн по регионам (РФ / ЕС / Global), языки RU+EN, вход Telegram **и** email. Архитектура: [0065](../specs/0065-global-open-club-architecture/index.md).

**Build approach:** Tracer Bullet (каждый срез сквозной: БД → API → Mini App / бот / админка / сайт, узкий, но настоящий).
**Workflow:** GA (после `/develop`: `/check verify`, `/test`, `/check review` свежей моделью, `/document`). Причина: ПДн (152-ФЗ и GDPR), RBAC, атомарная запись, рейтинг с аудитом, приёмка.

Источник требований: [docs/product/tz.md](../product/tz.md) (версия 1.1). Референсы дизайна: [docs/design/references/](../design/references/). Открытые решения: [docs/product/open-questions.md](../product/open-questions.md). Словарь терминов: [GLOSSARY.md](../../GLOSSARY.md).

_Это рекомендации, чтобы сборка шла по порядку, а не требования. Если ты уже знаешь, как строить фичу, можно сразу `/develop` и пропустить `/architect`. Когда фича `done`, решаешь ты._

## At a glance

| #   | Feature                                       | Phase      | Status      |
| --- | --------------------------------------------- | ---------- | ----------- |
| 1   | Стек и архитектура                            | Foundation | done        |
| 2   | Стандарты кода и инструменты                  | Foundation | done        |
| 3   | Модель данных                                 | Foundation | done        |
| 4   | Дизайн система и UI основа                    | Foundation | done        |
| 5   | Доступ, роли и защита ПДн                     | Foundation | done        |
| 6   | Вход в Mini App                               | Slice 1    | done        |
| 29  | PWA: вход через Telegram Login и установка    | Slice 1    | done        |
| 7   | Вход администратора и каркас админки          | Slice 1    | done        |
| 8   | Приглашения                                   | Slice 1    | done        |
| 9   | Заявка кандидата и решение                    | Slice 1    | done        |
| 10  | Членство и главная                            | Slice 1    | done        |
| 11  | Бот: запуск и уведомления о заявке            | Slice 1    | done        |
| 33  | Публичный сайт клуба                          | Slice 1    | done        |
| 31  | Площадки и фото                               | Slice 2    | done        |
| 12  | Календарь и карточка мероприятия              | Slice 2    | done        |
| 13  | Регистрация на мероприятие                    | Slice 2    | done        |
| 14  | Лист ожидания                                 | Slice 2    | done        |
| 15  | Мои мероприятия и отметка явки                | Slice 2    | done        |
| 16  | Напоминания о мероприятиях                    | Slice 2    | done        |
| 32  | Центр уведомлений в приложении                | Slice 2    | done        |
| 17  | Мой профиль и приватность                     | Slice 3    | done        |
| 18  | Каталог членов клуба                          | Slice 3    | done        |
| 19  | Членская карта с QR и проверка на входе       | Slice 3    | done        |
| 20  | Приостановка и прекращение членства           | Slice 3    | done        |
| 30  | Web Push в PWA                                | Slice 3    | done        |
| 21  | Турниры и результаты                          | Slice 4    | done        |
| 22  | LCC Rating                                    | Slice 4    | done        |
| 23  | Клубный рейтинг и профиль игрока              | Slice 4    | done        |
| 24  | Дашборд администратора                        | Slice 5    | done        |
| 25  | Объявления и шаблоны сообщений                | Slice 5    | done        |
| 26  | Аудит, настройки и экспорт                    | Slice 5    | done        |
| 27  | Эксплуатация: бэкапы, мониторинг, нагрузка    | Slice 5    | done        |
| 28  | Передача заказчику                            | Slice 5    | done        |
| 34  | Пилот и приёмка на стенде                     | Pilot      | in-progress |
| 73  | Admin desk for pilot evenings                 | Pilot      | done        |
| 80  | Admin desk QA polish                          | Pilot      | in-progress |
| 81  | Media on events and announcements             | Pilot      | planned     |
| 82  | Desk extras (waitlist, metro, notes)          | Pilot      | planned     |
| 35  | Live «Сейчас» и face-to-face часы             | Stage 2    | done        |
| 36  | Тренажёры / спринт (рефы 40–41)               | Stage 2    | done        |
| 37  | MVP UI polish (S06 / S08–09 / S12 / S13)      | Stage 2    | done        |
| 38  | Обложки и аватарки карточек мероприятий       | Stage 2    | done        |
| 39  | Разослать анонс мероприятия с A06             | Stage 2    | done        |
| 40  | S09 после завершения: орг, неявки, итоги      | Stage 2    | done        |
| 41  | Share cards «мой вечер»                       | Stage 2    | done        |
| 42  | Статистика вечера на S09 (реф 08)             | Stage 2    | done        |
| 43  | UI parity: оболочка и главная по рефам        | Stage 2    | done        |
| 44  | Переключатель темы в профиле (Q25)            | Stage 2    | done        |
| 45  | Home/list: myRegistration и hostName          | Stage 2    | done        |
| 46  | Home: несколько upcoming мероприятий          | Stage 2    | done        |
| 47  | Паритет S08/S09 по рефам (Milestone B)        | Stage 2    | done        |
| 48  | Позиция в листе ожидания на карточке          | Stage 2    | done        |
| 49  | Паритет S12 / S13 / S15 (Milestone C)         | Stage 2    | done        |
| 50  | Плотная позиция waitlist (compact rank)       | Stage 2    | done        |
| 51  | CTA оффера места на карточке списка           | Stage 2    | done        |
| 52  | Past list: EventCardPast / топ-3 сниппет      | Stage 2    | done        |
| 53  | Standings row: рейтинг (+ аватар)             | Stage 2    | done        |
| 54  | Bot handoff login (Mini App без initData)     | Stage 2    | done        |
| 55  | Standings row: rating Δ                       | Stage 2    | done        |
| 56  | MyEvents past: EventCardPast / топ-3          | Stage 2    | done        |
| 57  | Хаб тренажёров + мат в 1                      | Stage 2    | done        |
| 58  | Visual parity · все экраны члена              | Stage 2    | done        |
| 59  | Visual parity · админка (Phase G)             | Stage 2    | done        |
| 60  | Тренажёры · мат в N                           | Stage 2    | done        |
| 61  | Тренажёры · эрудиция                          | Stage 2    | done        |
| 62  | S09 · гистограмма и scatter вечера            | Stage 2    | done        |
| 63  | S09 · pre-event рейтинг для графиков          | Stage 2    | done        |
| 64  | Часы · свой контроль времени                  | Stage 2    | done        |
| 74  | A06 форма мероприятия по рефам 23–30          | Stage 2    | done        |
| 75  | A08 ввод результатов турнира                  | Stage 2    | done        |
| 76  | S10 запись, waitlist и оффер                  | Stage 2    | done        |
| 77  | S17 сканер QR на входе                        | Stage 2    | done        |
| 78  | Бот media /start и шаблон отмены              | Stage 2    | done        |
| 79  | Визуальный паритет оболочка и вступление      | Stage 2    | done        |
| 65  | Архитектура глобального клуба (1M, residency) | Global     | in-progress |
| 66  | Вход по email (связка с Telegram)             | Global     | planned     |
| 67  | Английский интерфейс                          | Global     | planned     |
| 68  | Онбординг и согласие на residency             | Global     | planned     |
| 69  | Региональные data planes (RU / EU / Global)   | Global     | planned     |
| 70  | Запас под 1M (scale hardening)                | Global     | planned     |
| 71  | Пакет GDPR + 152-ФЗ                           | Global     | planned     |
| 72  | Публичный сайт и письма на EN                 | Global     | planned     |

## Epics

- [foundations.md](./foundations.md): фичи 1–5, фундамент. 5 из 5 готово. Неделя 1–2 ТЗ.
- [joining.md](./joining.md): фичи 6–11, 29 и 33, срез 1, вступление по приглашению в Mini App и PWA (UC01, UC06) и публичный сайт с заявками интереса. 8 из 8 готово. Недели 3–4.
- [events.md](./events.md): фичи 31, 12–16 и 32, срез 2, площадки, мероприятия, запись и центр уведомлений (UC02, UC03). 7 из 7. Недели 5–6.
- [members.md](./members.md): фичи 17–20 и 30, срез 3, профиль, каталог, карта, проверка на входе, блокировка, Web Push (UC05, UC07). 5 из 5. Недели 5–7.
- [chess.md](./chess.md): фичи 21–23, срез 4, турниры и рейтинг (UC04). 3 из 3. Неделя 8.
- [operations.md](./operations.md): фичи 24–28, срез 5, админка, эксплуатация, приёмка. 5 из 5. Недели 9–12.
- [pilot.md](./pilot.md): фичи 34, 73, 80–82. Пилот и акт (34 in-progress); admin desk (73 done); QA polish / media / desk extras (80–82 planned). Staging на lawyerchess.com; parked для акта: Q33 / production S3 / Android·Desktop·PWA.
- [stage2.md](./stage2.md): 35–64 and reference gaps 74–79 done; 34 акт parked (Q33 / production S3 / device matrix).
- [global.md](./global.md): фичи 65–72, один клуб на весь мир. 65 in-progress (0065, Q34/Q37 decided); 66–72 planned. **Порядок снова:** добить акт **34** → затем `/architect` 66…72 (дизайн 65 уже зафиксирован, код Global не начинаем до прогресса по акту).

Номера фич постоянные и порядок сборки не задают: порядок задаёт место в таблице и в файле среза (29 строится сразу после 6, 31 перед 12, 32 после 16, 30 после 20).

Главная S06 собирается по частям: фича 10 делает каркас и статус членства, 12 добавляет «ближайшее мероприятие», 23 — «мой рейтинг» и «недавние итоги», 25 — объявления. Какой экран ТЗ опирается на какой референс и где референса нет: [docs/design/screen-map.md](../design/screen-map.md).

## Deferred

Вне MVP по разделу 20 ТЗ. Держим здесь, чтобы план оставался честным.

- **Онлайн партии, движок, античит, трансляции** · needs a decision
- **Автоматическая швейцарская жеребьёвка** · needs a decision · from spec 0072 (вне AC-8)
- **Сегменты рассылки и отложенная отправка** · needs a decision · from spec 0072; частично UX рассылки → фича **80**, сегменты → отдельное решение при запросе ops
- **Заметки админа / взносы / lineage приглашения в досье** → фича **82** (planned); взносы по ТЗ A06 «без взноса» в пилоте не вводим, пока нет правовой оценки
- **Платное членство и платежи** (после правовой оценки) · needs a decision
- **Английский язык интерфейса** → фича **67** (planned, Global)
- **Вход по email** (связка с Telegram) → фича **66** (planned, Global); телефон OTP пока не в плане
- **Партнёрские приглашения, онлайн запись на циклы, экспорт протоколов, интеграция с турнирным ПО** (этап 2)
- **Share cards «мой вечер»** после турнира → фича **41** (done)
- **Live «Сейчас» + face-to-face часы + тренажёры** → фича **35** (done); тренажёры **36/57/60/61** (done). Разбор: [findings.md](../design/references/findings.md)#пересмотр-скринов-2026-11-26-не-только-часы
- **Продвинутая аналитика вечера** (реф 08) → фича **42** (done); гистограмма/scatter → **62** (done); pre-event → **63** (done)
- **Реферальные баллы и трофеи** (у VibeChess есть; у нас приглашения только от администрации)
- **Многоязычность сверх RU+EN** (другие языки после Global)
- **Форматы:** арена, шахматы 960, bughouse, олимпийка, командная швейцарка, матч 1v1
- **Тренажёры и задачи** → **36/57/60/61** done; club-approved bank still open
- **Акт / боевой домен / S3 / Q33** → pilot 34 (Q01 ФИО закрыт 2026-12-10; акт ждёт Q33 и боевой домен/S3)
- **Live pairing / стол / цвет на «Сейчас»** · needs a decision · from spec 0034
- **Кастомный контроль часов** → фича **64** (spec 0063)
- **Переключатель светлой темы** → фича **44** (done)
- **Home myRegistration / hostName / multi upcoming** → фича **45** (done)
- **Приватные заметки о сопернике** на профиле · needs a decision
- **Сезоны рейтинга и фильтр по площадкам** · needs a decision
- **Кнопка «разослать анонс/отмену» с A06** → фича **39** (done)
- **Посты объявлений в клубный чат** (Q14 stage 2) · from spec 0029 · needs a decision
- **Clock move / flag summary на S09** · needs move-level data
- **Persist casual free games from clocks** · needs a decision · from 0034

## Legend

**Решающий пункт (decision box).** У каждой фичи ровно один пункт, чья подпись заканчивается на `(spec)`. Скиллы находят его по этому суффиксу. Остальные пункты исполнительные, `/architect` их не отмечает.

| Состояние                      | Кто ставит                        | Что видно у фичи                                                                                                                        |
| ------------------------------ | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `planned` · needs a decision   | `/scope`                          | один пункт: `Design it (spec): /architect <feature>`                                                                                    |
| `in-progress` (спроектирована) | `/architect` при записи спеки     | `Design it` отмечен; ссылка на спеку; `Build it: /develop <feature>` + 2–5 вех; `Verify it`, `Test it`, `Review it`, `Document it` (GA) |
| `in-progress` (строится)       | `/develop`                        | вехи отмечаются по одной; путь к коду заполнен                                                                                          |
| `done`                         | ты, когда решишь; `/sync` сверяет | для GA подсказка: после `/test`                                                                                                         |

- **Следующий шаг** всегда первый неотмеченный пункт.
- **needs a decision**: сначала `/architect`; метка снимается, когда спека записана.
- **Атомарные задачи сборки** живут в `## Build plan` спеки, здесь только вехи.
- **Статусы:** `planned` → `in-progress` → `done`, плюс `dropped` (исключено, хранится для истории).
- **Тег уровня** у заголовка (например `· Beta`) меняет строгость одной фичи; без тега наследуется GA.
- **Строка указателей** (`spec <n> · code in <path>`) появляется, только когда спека и код существуют.
