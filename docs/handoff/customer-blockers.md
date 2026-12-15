# Вопросы заказчику (блокеры пилота и акта)

Без ответов акт и пилот с реальными членами не начинаем. Staging acceptance на вымышленных данных можно вести параллельно (см. [pilot-runbook.md](./pilot-runbook.md)).

## Обязательно до пилота / акта

### Q01 — Оператор ПДн и владелец ПО

Кто юридический оператор персональных данных и владелец ПО?

- [x] физлицо
- [ ] ИП
- [ ] юрлицо (укажите полное наименование и ОГРН)
- [ ] НКО

Текст для политики конфиденциальности и интерфейса (вместо заглушки).

**Ответ заказчика:** физлицо; форму позже могут сменить. ФИО: **Асланов Назир Имамудинович** (2026-12-10) → в UI/политике это имя.

**Дата:** 2026-11-29 (форма); 2026-12-10 (ФИО)

### Q33 — Контент публичного сайта

Нужны финальные тексты, фото, логотип, контакты, ссылка на канал клуба; доступы к Яндекс Вебмастеру / Search Console / Метрике (если используете).

До ответа сайт остаётся на черновиках и **не** публикуется в индекс.

**Ответ / вложения (2026-12-12):**

- [x] Логотип: утверждён из `docs/design/brand/` (уже в UI)
- [x] Тексты сайта: оставляем текущие черновики на пилот (правка позже)
- [ ] Контакты: не готовы
- [ ] Канал клуба: ещё не создан
- [ ] Метрика / Вебмастер / Search Console: позже
- [ ] Фото/обложки: заказчик добавляет через админку по мере готовности

Индексацию не включать, пока нет контактов и канала.

**Дата:** 2026-11-29; обновление 2026-12-12

## Staging (уже есть)

### Q17 — Хостинг и S3 в РФ

**Staging VPS:** да — `85.198.87.91`, стек `compose.staging.sslip.yml` в `/opt/lcc/` (legacy compose name), хосты **lawyerchess.com**. Repo `/opt/lcc/repo` @ `4b0309a` (2026-12-15). Webhook бота → `https://app.lawyerchess.com/v1/telegram/webhook` (ok, pending=0). На стенде пока **тестовый** бот `@Code1618bot` (Login Widget: **Bot domain invalid**). Для акта/боя нужен постоянный бот: новый token/username в env + Domain/Menu/webhook на `app.lawyerchess.com`. Сайт: при сборке обязательно `PUBLIC_SITE_ORIGIN=https://lawyerchess.com`, `PUBLIC_API_BASE=https://app.lawyerchess.com`, `PUBLIC_APP_ORIGIN=https://app.lawyerchess.com`, `PUBLIC_TELEGRAM_BOT_USERNAME` (иначе localhost в HTML — DEF-003).  
**Файлы на staging:** локальный volume API (`FILES_LOCAL_DIR`), не отдельный S3.  
**Production VPS / S3 бакеты для боя:** ещё не зафиксированы (нужны до боевого выката и акта).  
**Дата обновления:** 2026-12-10

### Q21 — Домены

**Канон (staging = этот VPS):**

- Mini App / PWA: `https://app.lawyerchess.com`
- Admin: `https://admin.lawyerchess.com`
- Сайт: `https://lawyerchess.com`
- Webhook / menu: `https://app.lawyerchess.com` (BotFather Domain = `app.lawyerchess.com`)

DNS A → `85.198.87.91`. Временные sslip-хосты сняты из Caddy.

**Дата обновления:** 2026-12-14

## Повторный API smoke (инженер)

SSH: `~/.ssh/id_ed25519_lcc` → Host `lcc-staging` (`root@85.198.87.91`). Токен бота **не** копировать на локальную машину: скрипт гонять в контейнере api.

```bash
scp infra/scripts/staging-uc-smoke.mjs infra/scripts/staging-uc-smoke-setup.sql root@lcc-staging:/tmp/
ssh lcc-staging 'docker exec -i lcc-staging-sslip-postgres-1 psql -U lcc -d lcc -v ON_ERROR_STOP=1 < /tmp/staging-uc-smoke-setup.sql'
# note CAP= and DEADLINE= ids from NOTICE output, then:
ssh lcc-staging 'docker cp /tmp/staging-uc-smoke.mjs lcc-staging-sslip-api-1:/tmp/ && docker exec -w /app/apps/server \
  -e STAGING_BASE=https://app.lawyerchess.com \
  -e SMOKE_CAP_EVENT_ID=<CAP> -e SMOKE_DEADLINE_EVENT_ID=<DEADLINE> \
  lcc-staging-sslip-api-1 node /tmp/staging-uc-smoke.mjs'
```

`APP_ENV` must be `staging` (set in compose). Primary actor: demo telegram `9000000004` (demo_member_a).

**2026-12-10:** seed:demo + smoke setup SQL → **20/20 pass** (deadline/capacity/waitlist/offer/expire).

## После ответов (чеклист с нашей стороны)

1. Обновить `docs/product/open-questions.md` — Q01 форма + ФИО decided (2026-12-10); Q33 partial; Q17/Q21: staging на `lawyerchess.com`, бой ждёт production VPS/S3.
2. Снять `TODO(customer)` в [index.md](./index.md) ownership для staging VPS/бота — **частично**; production S3 / GlitchTip / release tag / BotFather confirm остаются.
3. Независимый человек: [dry-run-log.md](./dry-run-log.md) — **pass** (Nazir93, 2026-11-29).
4. Staging: device matrix + k6 → `docs/ops/` — можно на вымышленных данных; API re-smoke на актуальном `main`.
5. Заполнить `docs/acceptance/*`, закрыть critical/high в defects — local/staging fictional; акт без production VPS/S3 и хвоста Q33 нельзя.
6. Акт (вне репозитория); ротация ключей по [deploy.md](./deploy.md) — после Q33 контактов/канала и production evidence.
