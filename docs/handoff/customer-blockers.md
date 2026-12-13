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

**Staging VPS:** да — `85.198.87.91`, стек `compose.staging.sslip.yml` в `/opt/lcc/`, живые хосты sslip (проверено 2026-12-06; повтор 2026-12-10 15:27 UTC: `/live` `/ready` `/healthz` app/admin/m → 200, сайт → 200).  
**Файлы на staging:** локальный volume API (`FILES_LOCAL_DIR`), не отдельный S3.  
**Production VPS / S3 бакеты для боя:** ещё не зафиксированы (нужны до боевого выката и акта).  
**Дата обновления:** 2026-12-10

### Q21 — Домены

**Временные (staging):**

- Mini App / PWA: `https://app.85-198-87-91.sslip.io/` (+ `m.85-198-87-91.sslip.io` для чистого SW)
- Admin: `https://admin.85-198-87-91.sslip.io/`
- Сайт: `https://85-198-87-91.sslip.io/`

**Боевой домен клуба:** **`lawyerchess.com`** — DNS A на `85.198.87.91`; Caddy+TLS+env+menu/webhook на VPS (2026-12-11). Хосты: сайт `https://lawyerchess.com`, app `https://app.lawyerchess.com`, admin `https://admin.lawyerchess.com` (sslip оставлен как backup). В BotFather: Domain / Mini App URL = `app.lawyerchess.com`.  
**Дата обновления:** 2026-12-11

## Повторный API smoke (инженер)

SSH: `~/.ssh/id_ed25519_lcc` → Host `lcc-staging` (`root@85.198.87.91`). Токен бота **не** копировать на локальную машину: скрипт гонять в контейнере api.

```bash
scp infra/scripts/staging-uc-smoke.mjs infra/scripts/staging-uc-smoke-setup.sql root@lcc-staging:/tmp/
ssh lcc-staging 'docker exec -i lcc-staging-sslip-postgres-1 psql -U lcc -d lcc -v ON_ERROR_STOP=1 < /tmp/staging-uc-smoke-setup.sql'
# note CAP= and DEADLINE= ids from NOTICE output, then:
ssh lcc-staging 'docker cp /tmp/staging-uc-smoke.mjs lcc-staging-sslip-api-1:/tmp/ && docker exec -w /app/apps/server \
  -e STAGING_BASE=https://app.85-198-87-91.sslip.io \
  -e SMOKE_CAP_EVENT_ID=<CAP> -e SMOKE_DEADLINE_EVENT_ID=<DEADLINE> \
  lcc-staging-sslip-api-1 node /tmp/staging-uc-smoke.mjs'
```

`APP_ENV` must be `staging` (set in compose). Primary actor: demo telegram `9000000004` (demo_member_a).

**2026-12-10:** seed:demo + smoke setup SQL → **20/20 pass** (deadline/capacity/waitlist/offer/expire).

## После ответов (чеклист с нашей стороны)

1. Обновить `docs/product/open-questions.md` — Q01 форма + ФИО decided (2026-12-10); Q33 ещё open; Q17/Q21: staging sslip зафиксирован, бой ждёт домен/S3.
2. Снять `TODO(customer)` в [index.md](./index.md) ownership для staging VPS/бота — **частично**; домен боя / S3 / GlitchTip / release tag остаются.
3. Независимый человек: [dry-run-log.md](./dry-run-log.md) — **pass** (Nazir93, 2026-11-29).
4. Staging: device matrix + k6 → `docs/ops/` — **можно на sslip** (вымышленные данные); API re-smoke — после staging bot token.
5. Заполнить `docs/acceptance/*`, закрыть critical/high в defects — local/staging fictional; акт без боевого домена / Q33 нельзя (Q01 ФИО закрыт).
6. Акт (вне репозитория); ротация ключей по [deploy.md](./deploy.md) — после Q33 ассетов и production evidence.
