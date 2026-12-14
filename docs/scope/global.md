# Global: один клуб на весь мир

После пилота и акта (фича 34). Один Lawyer Chess Club, не сеть клубов. Ориентир до **1 000 000** пользователей. Данные по регионам (РФ / ЕС / остальной мир). Языки: русский и английский. Вход: Telegram и email.

Решения заказчика 2026-12-12: один клуб · 1M · residency RU/EU/Global · RU+EN · Telegram+email. Архитектурный каркас: спека [0065](../specs/0065-global-open-club-architecture/index.md) (Proposed).

### 65. Архитектура глобального клуба (1M, residency) · in-progress

Зафиксировать целевую архитектуру: один клуб, три региона хранения ПДн, запас под миллион пользователей, границы модулей и что не ломаем в текущем MVP.
**Done when:** принята спека 0065 с AC по residency, масштабу, auth и i18n; ADR/следствия для 0001 обновлены или supersede отмечен; открытые вопросы Q34+ закрыты или Assumed.
**Spec:** [0065](../specs/0065-global-open-club-architecture/index.md)

- [x] Design it (spec): `/architect global architecture 1M residency` · [0065](../specs/0065-global-open-club-architecture/index.md)
- [ ] Build it: `/develop 65` (umbrella: no app code; complete child design chain + 0001 addendum honesty)
  - [ ] Architect children 66 → 67 → 68 → 69 → 71 → 70 → 72
  - [ ] Confirm 0001 Global addendum still accurate when 65 closes
- [ ] Verify it: `/check verify 65`
- [ ] Test it: `/test 65` (N/A docs only unless contracts added)
- [ ] Review it (fresh model): `/check review 65`
- [ ] Document it: `/document 65`

### 66. Вход по email (и связка с Telegram) · planned · needs a decision

Человек может зарегистрироваться и войти по email (magic link или код), при желании привязать Telegram. Один аккаунт, один `user` / членство.
**Done when:** email signup/login на PWA работает без Telegram; можно связать telegram_id; RBAC и сессии те же, что у Telegram; rate limit и аудит на месте.
Needs spec: yes.

- [ ] Design it (spec): `/architect email auth`

### 67. Английский интерфейс · planned

Включить `en` во всех клиентах (web, admin, site, bot тексты где применимо) через `@lcc/i18n`; выбор языка в профиле и на публичном сайте.
**Done when:** все пользовательские строки имеют EN; переключатель языка сохраняется; дефолт по `Accept-Language` / Telegram language_code с fallback на RU.
Needs spec: yes (locale rules + bot copy).

- [ ] Design it (spec): `/architect english i18n`

### 68. Онбординг и согласие на residency · planned · needs a decision

При регистрации человек указывает регион / юрисдикцию хранения ПДн (РФ, ЕС, Global), видит нужную политику (152-ФЗ / GDPR), даёт согласие. Маршрутизация записи в правильный data plane.
**Done when:** регистрация без выбора региона невозможна; смена региона только через support/admin с аудитом; политики и чекбоксы соответствуют Q01/юристу.
Needs spec: yes.

- [ ] Design it (spec): `/architect residency onboarding consent`

### 69. Региональные data planes (RU / EU / Global) · planned · needs a decision

Три контура хранения (или логически изолированные БД/бакеты) с маршрутизацией API по residency пользователя. ПДн не утекают между регионами без правового основания.
**Done when:** запись и чтение ПДн идут только в свой регион; файлы и бэкапы тоже; runbook failover/restore по региону; NFR наблюдаемости на каждый plane.
Needs spec: yes.

- [ ] Design it (spec): `/architect regional data planes`

### 70. Запас под 1M (scale hardening) · planned · needs a decision

Довести инфра и приложение до целевой нагрузки: пулы, очереди, кэш, CDN статики, горизонтальное API/worker, лимиты, нагрузочные сценарии k6 на 1M-профиль (не «все онлайн сразу», а реалистичный DAU/пики мероприятий).
**Done when:** есть целевые цифры (DAU, RPS, p95) в спеке; staging/load evidence; узкие места (рейтинг, запись на ивент, нотификации) выдерживают согласованный пик.
Needs spec: yes.

- [ ] Design it (spec): `/architect scale hardening 1M`

### 71. Пакет GDPR + 152-ФЗ · planned · needs a decision

Юридически и продуктово: политики, права субъекта (доступ, удаление, экспорт), сроки хранения, DPA с процессорами, cookie/согласие на сайте для EN/EU.
**Done when:** юрист/заказчик утвердил тексты; технические эндпоинты export/erase работают по региону; публичный сайт и app показывают верную политику.
Needs spec: yes.

- [ ] Design it (spec): `/architect gdpr 152 compliance pack`

### 72. Публичный сайт и коммуникации на EN · planned

Лендинг и системные письма (email) на русском и английском; часовые пояса в копирайте мероприятий; контакты для международной аудитории.
**Done when:** site RU/EN; transactional email templates RU/EN; Q33 ассеты учтены для обеих локалей.
Needs spec: yes (content + mail provider).

- [ ] Design it (spec): `/architect global site email copy`
