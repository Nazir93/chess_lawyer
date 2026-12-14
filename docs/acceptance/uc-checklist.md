# Чек лист UC01–UC07 (ТЗ §7)

Стабильные ID для ссылок из [defects.md](./defects.md). Отмечайте после проверки на стенде.

**Staging evidence 2026-12-06 UTC (re-smoke evening)** · host `https://app.85-198-87-91.sslip.io` · `lcc/api:sslip` + `lcc/web:sslip` (trainers @ `de26e8d` / PR #13) · `seed:demo` fictional · method: signed Mini App initData API smoke (demo `9000000002`) + shell/browser; not full bot UI.

**Re-smoke 2026-12-10 ~15:44 UTC:** SSH `id_ed25519_lcc`; setup SQL + smoke → **20/20 pass** (deadline, waitlist, offer, **UC03-AC4** expire→next via worker poller).

**Re-smoke 2026-12-14 ~21:15 UTC:** host `https://app.lawyerchess.com` @ `de6be39`; demo «ближайшая встреча» cutoff extended (+2d) after 409 on unregister; setup SQL + smoke → **20/20 pass**.

**Re-smoke 2026-12-14 ~22:10 UTC:** host `https://app.lawyerchess.com` @ `b27e9fd`; site rebuilt (no localhost); health `/live` `/ready` `/healthz` 200; setup SQL + smoke → **20/20 pass**.

## UC01 Вступление

- [ ] **UC01-AC1** Администратор создаёт приглашение — pending (admin UI / Telegram)
- [ ] **UC01-AC2** Кандидат открывает его в Mini App или PWA — pending device
- [x] **UC01-AC3** Вход через Telegram — API: `POST /v1/auth/telegram/miniapp` → 200 + `__Host-lcc_app` (demo_member_a / `9000000004`; earlier pass used 9000000002 admin by mistake)
- [ ] **UC01-AC4** Заявка заполняется и отправляется — pending
- [ ] **UC01-AC5** Проверка и одобрение администратором — pending
- [ ] **UC01-AC6** Выдаётся членский номер — pending (seed already has numbers; live issue flow not run)
- [x] **UC01-AC7** Открывается закрытый доступ — `/v1/me` + `/v1/home` 200 for active member
- [ ] **UC01-AC8** Уходит уведомление кандидату/члену — pending (bot message not observed this pass)

## UC02 Запись

- [x] **UC02-AC1** Член открывает мероприятие — `GET /v1/events?tab=upcoming` 200 (published demo event)
- [x] **UC02-AC2** Сервер проверяет членство — suspended member `/v1/home` → 403 (prior pass)
- [x] **UC02-AC3** Сервер проверяет дедлайн — re-smoke 2026-12-10: `Smoke: deadline closed` → 409 `event_cutoff_passed`
- [x] **UC02-AC4** Сервер проверяет места — re-smoke: capacity=1 → второй член `waitlisted` (не overflow)
- [x] **UC02-AC5** Регистрация атомарно фиксируется (идемпотентность) — re-smoke 2026-12-10: same Idempotency-Key → same registration id, status `registered`
- [ ] **UC02-AC6** Бот подтверждает запись — pending Telegram observe; outbox `registration.created` на fill (proxy в smoke)
- [x] **UC02-AC7** При заполнении включается лист ожидания — re-smoke: `waitlisted` pos=1

## UC03 Отмена и лист ожидания

- [x] **UC03-AC1** Участник отменяет запись — re-smoke 2026-12-10: `unregister` → `cancelled`
- [x] **UC03-AC2** Место предлагается первому в очереди — re-smoke: после cancel A → B `offered`
- [ ] **UC03-AC3** Бот (и Web Push, если включён) присылает предложение с дедлайном — pending (VAPID empty; Telegram `chat not found` for demo ids)
- [x] **UC03-AC4** Без подтверждения место уходит следующему — re-smoke: expire pending offer → B `offer_expired`, C `offered`

## UC04 Публикация результатов

- [ ] **UC04-AC1** Организатор вносит или импортирует итоги — pending admin UI (seed already published one rated event)
- [ ] **UC04-AC2** Проверка полноты и допустимости — pending
- [ ] **UC04-AC3** Администратор подтверждает — pending
- [x] **UC04-AC4** Пересчёт рейтинга и протокол (модуль rating) — standings / `/v1/ratings` 200; past `resultsTop` length 2

## UC05 Блокировка

- [ ] **UC05-AC1** Администратор приостанавливает членство — pending (used seeded suspended)
- [x] **UC05-AC2** Сервер сразу отказывает в закрытых ресурсах во всех клиентах — suspended `/v1/home` → 403
- [ ] **UC05-AC3** Активные сессии отзываются — pending
- [ ] **UC05-AC4** Доступ к закрытому чату синхронизируется в пределах прав бота — pending / N/A chat
- [ ] **UC05-AC5** Действие пишется в аудит — pending

## UC06 Вход в PWA

- [x] **UC06-AC1** Член открывает PWA — HTTPS app shell 200 + noindex
- [ ] **UC06-AC2** «Войти через Telegram» — Login Widget on bare browser: **Bot domain invalid** (sslip not allowed for Widget; expected — use Mini App / handoff)
- [x] **UC06-AC3** Сервер проверяет подпись данных Telegram — miniapp initData HMAC accepted
- [x] **UC06-AC4** Аккаунт находится по `telegram_id` — auth returns member base
- [x] **UC06-AC5** Выдаётся сессия — `__Host-lcc_app` Secure HttpOnly
- [ ] **UC06-AC6** Предлагаются установка и уведомления — pending device (VAPID empty on sslip)

## UC07 Проверка на входе

- [ ] **UC07-AC1** Организатор открывает S17 — pending device
- [ ] **UC07-AC2** Сканирует QR члена — pending
- [x] **UC07-AC3** Сервер выдаёт QR члену — `GET /v1/me/card` 200 + `qrToken` (demo_member_a); verify as non-organizer → 403 (RBAC)
- [ ] **UC07-AC4** Сервер проверяет членство при verify — pending (needs organizer session)
- [ ] **UC07-AC5** Сервер проверяет запись — pending
- [ ] **UC07-AC6** Отметка явки сохраняется — pending

## Notes

- DEF-002 re-verified: `GET /v1/events?tab=past` → 1 completed + `resultsTop` length 2.
- DEV_SESSION: `POST /v1/dev/sessions` → 404 (AC-6).
- DEF-001: see `docs/ops/load-results.md`.
- Trainers sprint (0055): `lcc/web:sslip` bundle contains `now.openSprint` / `trainers.sprintTitle`; UI CTA smoke needs Mini App session (device).
