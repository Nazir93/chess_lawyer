# Server (`apps/server`)

NestJS modular monolith. Entry points: `src/main.api.ts`, `src/main.worker.ts`.

## Module layout

Each feature lives under `src/modules/<name>/` with layers `http` → `application` → `domain` ← `infra`. Public surface is only `index.ts`.

## Access / auth (features 5–7)

- Principal + TZ 3.2 matrix: `modules/access/domain` (pure) and `MatrixPolicy`. Global `admin`/`superadmin` roles stay on the principal even without active membership. `RoleGrantService` owns `roles` writes: event `organizer` (feature 15) and global admin grant/revoke helpers (`insertGlobalAdminInTx`, `deleteGlobalAdminInTx` with last-superadmin `FOR UPDATE`). Superadmin-only policies: `audit.read`, `admin.assignRoles`, `settings.write`, `admin.export`, `erasure.fulfill`.
- Sessions: `@nestjs/authentication` + `PostgresSessionStore`; app cookie `__Host-lcc_app` (Lax) or `lcc_app` when `SESSION_COOKIE_SECURE=0` (local HTTP). Admin cookie `__Host-lcc_admin` / `lcc_admin` (Strict, BR06). DEV_SESSION with `client=admin` sets the admin cookie (MFA marked verified). Soft-revoked rows must not appear in `listUserSessions`.
- Mini App auth: `POST /v1/auth/telegram/miniapp` — `verifyInitData`. Fallback when initData is empty: bot `/start` «Войти по ссылке» → `POST /v1/auth/telegram/handoff` (HMAC token, one-time Valkey kind `handoff`, 10m TTL; spec 0052). PWA Login: `POST /v1/auth/telegram/login` — `verifyTelegramLogin`. Admin: `POST /v1/auth/admin/*` — Login → enroll/MFA tokens → TOTP/backup → admin cookie. Valkey replay kinds `initdata` / `tglogin` / `adminlogin` / `handoff`.
- `AdminClientPolicy.adminSurface`: `client === "admin"` and global admin/superadmin role. `adminSession` also admits event organizers (active membership). Logout uses `adminSession`. Env: `MFA_ENCRYPTION_KEY`, `ADMIN_ORIGIN`.
- Module `modules/admin`: session probe + `GET /v1/admin/dashboard` facade (BR18 stale apps, leads, tournaments, events KPIs). Organizer payload: `kpis: null`, own events only. A11 HTTP: roles (audit in same txn via access helpers), settings BR proxy, members CSV export facade (membership + profiles + events + rating; no module cycles). Specs: `0028`, `0030`. `GET /v1/admin/audit` does not write `AUDIT_READ` and hides that action unless `action` is set (spec 0072 AC-7).
- Specs: `0004`, `0005`, `0006`, `0007`. ASVS: `docs/security/asvs-l2.md`.

## Invites (feature 8)

- Module `modules/invites`: issue/list/revoke/redemptions (admin) and redeem (app). Opaque `base64url` code, `INVITE_CODE_PEPPER` hash at rest, BR01–BR03 from `settings`.
- Redeem is atomic (`used_count < max_uses` + unique user); same user re-redeem is idempotent success. FailCounter scope `invite_redeem` (not shared with `admin_mfa`).
- Audit `INVITE_ISSUE` / `INVITE_REVOKE` / `INVITE_REDEEM` written in the same DB transaction as the state change.
- Spec: `docs/specs/0008-invites/index.md`.

## Applications (feature 9)

- Module `modules/applications`: candidate draft/submit/withdraw and admin review (needs_info / approve / reject). TZ 3.3 transitions; create gated by unused invite redemption via invites public API; consents via profiles.
- Approve (feature 10): same txn calls `membership.grantOnApprove` + `profiles.ensureMemberProfile`. Status mutations use `UPDATE … RETURNING`. Self-review forbidden.
- Outbox events for status changes (delivery in feature 11). Spec: `docs/specs/0009-candidate-application/index.md`.

## Membership (features 10 + 19 + 20)

- Module `modules/membership`: `grantOnApprove` (seq → `LCC-####` via BR13), admin `GET /v1/admin/members`, `findActiveByUserId` / `findActiveByNumber` for events. Sole writer of `memberships` (incl. `status_changed_at`). Card: `GET /v1/me/card` issues BR07 HMAC QR token (`CARD_QR_SECRET`); Valkey one-time jti consume for door verify. Status: `POST …/suspend|terminate|restore` (reason, audit, `SessionService.revokeAll`, outbox `membership.*`). Provides `MEMBERSHIP_ERASURE_PORT` (`terminateForErasure` + `skipMemberNotify` on outbox). Specs: `0010`, `0022`, `0023`, `0030`.

## Home (features 10 + 12 + 25)

- Module `modules/home`: `GET /v1/home` facade (membership card + `events.listUpcomingSummaries` capped feed + published announcements preview). Exists so membership and events do not import each other. `@Global` also binds `MEMBERSHIP_ERASURE_PORT` for profiles erasure fulfill (feature 26).

## Content / announcements (feature 25)

- Module `modules/content`: sole writer of `announcements`. Admin draft/PATCH/publish/soft-unpublish; member list/detail (`Cache-Control: no-store`). Publish may insert outbox `announcement.published` (notify flag; re-publish defaults notify=false). Conditional SQL publish transition; audit via `afterWrite(tx)`. No Nest import of `notifications`. Spec: `0029`.

## Events (features 12–15 + 19)

- Module `modules/events`: admin CRUD/publish/cancel/complete; `POST …/announce` (Idempotency-Key, club-wide `event.announce` outbox + `EVENT_ANNOUNCE`); member list/detail/ICS; register/unregister with `Idempotency-Key`, FOR UPDATE capacity; waitlist + `seat_offers` (FIFO / broadcast near cutoff); offer accept/decline; `SeatOfferExpiryService` poller (BR10); `GET /v1/me/events`; participants/checkin/onsite (admin participant `waitlistPosition` is dense rank; `userId` on the DTO); `POST /v1/checkin/verify` (QR door, Mini App session, no `adminSession` Can); complete → `no_show` leftovers; event organizers via access `RoleGrantService` (`listOrganizersForEvents` batch). Member DTOs carry `coverFileId` (venue) + `participantsPreview` (cap 5, active + registered/attended, Q27 catalog mask via `profiles`; admin lists skip preview). List/home also enrich `hostName` (earliest organizer) and slim `myRegistration` (`status` + dense `waitlistPosition` when waitlisted + `offerExpiresAt` when offered; raw ticket stays in DB for FIFO) for the caller only (admin list always null registration). Past list and `listMine` past enrich `resultsTop` via `tournaments.getPublishedTop3ByEventIds` (specs 0050, 0054). Member detail also returns `organizers`, Q28-filtered `noShows`, and `completionSummary` on completed events. Standings include `eveningStats` (played / firstTimers / games / white·black points; spec 0040).
- Specs: `0014`, `0015`, `0016`, `0017`, `0022`, `0036`, `0037`, `0038`, `0043`, `0044`, `0046`, `0048`, `0049`, `0050`, `0054`.

## Tournaments (feature 21)

- Module `modules/tournaments`: results for event-bound tournaments (`games_results` versions). Admin `GET/PUT/POST /v1/admin/tournaments/:eventId/…` (games, CSV import, validate, submit, publish); member `GET /v1/events/:id/standings` after publish; public batch `getPublishedTop3ByEventIds` for past list / home. Domain: validation, Q29 standings/tiebreaks, CSV parse. Publish/correct → outbox `tournament.published` / `tournament.corrected`. Reads `events`/`registrations` tables in own store (no Nest import of `events`). Spec: `0025`, `0050`.

## Rating (features 22 + 23)

- Module `modules/rating`: sole writer of `member_ratings` and `rating_ledger`. Q04 Elo in `domain/elo.ts` (`lcc-elo-v1`, start 1200, K 40/20, batch per tournament). Outbox drain: `tournament.published|corrected`, `membership.granted` seed. Correction/recalculate appends new runs (ledger history kept) and rebuilds current ratings from the tournament forward. Admin A09: `GET /v1/admin/rating/ledger`, `POST /v1/admin/rating/recalculate` + audit `RATING_RECALCULATE`. Member reads: `GET /v1/ratings` (leaderboard, Q30 Δ, provisional, catalog mask); `getMemberSummary` for home/profile/catalog. Specs: `0026`, `0027`.
- Facade: `home` exports `MemberPublicReadService` as `MEMBER_RATING_PORT` (profiles injects optionally; **no** `profiles→rating`) and binds `STANDINGS_RATING_PORT` to `RatingReadService` (no Nest cycle with `RatingService`). `tournaments.listMemberHistory` / `memberPlayStats` / `getLatestPublishedTop3` for S13 history and S06 recentResults; member `getStandings` enrich via port + catalog mask + rating/Δ (specs 0051, 0053; Δ only when `ratingPolicy=rated`).

## Notifications / bot (features 11 + 16 + 25 + 30)

- Module `modules/notifications`: sole Telegram Bot HTTP client and Web Push sender (`web-push` + VAPID). `POST /v1/telegram/webhook` (secret header + `telegram_updates` claim via auth). Private `/start` may issue handoff deep link (spec 0052) and, for members, a text evening card for the nearest published event (no broken photo URL; spec 0077); `/help` by principal. Worker/local poller drains `application.*`, `lead.created`, event topics (`event.cancelled` carries `reason` for template placeholders), `announcement.published` / `broadcast.requested`, and `membership.suspended|terminated|restored` (notify + revoke push on suspend/terminate + cancel upcoming regs + optional chat kick). Poller has a re-entrancy guard; announcement/broadcast/`event.announce` consumers chunk 25 recipients per tick (cursor in outbox payload); Telegram 429 honors `retry_after`. Message templates: DB-backed bodies via `MessageTemplatesService` (always read DB on render; registry `wired` true only for keys the consumer uses). Admin broadcast: reason required, `Idempotency-Key`, channel matrix. `EventReminderService` enqueues BR17 windows. Prefs: `profiles.notification_prefs.eventReminders` / `webPush`. Push APIs: `GET /v1/push/vapid-public-key`, `POST|DELETE /v1/push/subscribe`. Inbox: `GET /v1/notifications`, `POST /v1/notifications/read`.
- Env: `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_WEBHOOK_URL`, `TELEGRAM_CLUB_CHAT_ID` (optional Q14). Specs: `0011`, `0018`, `0019`, `0023`, `0024`, `0029`, `0052`, `0077`.

## Leads / public site API (feature 33)

- Module `modules/leads`: `POST /v1/public/leads` (`@Public`, Origin allowlist, captcha, BR16 Valkey counters, opaque 202); admin A12 list/patch/`POST …/invite` via `invites.issue`; BR15 purge scheduler; `invite.redeemed` outbox consumer deletes linked lead.
- Env: `LEADS_PUBLIC_ENABLED`, `PUBLIC_SITE_ORIGIN`, `SMARTCAPTCHA_SERVER_KEY`, `CAPTCHA_BYPASS_TOKEN`. Spec: `docs/specs/0012-public-site-leads/index.md`.

## Profiles (features 17 + 18)

- Module `modules/profiles`: `GET/PATCH /v1/me/profile`, `PATCH /v1/me/settings` (visibility flags Q03, language, notification prefs + PWA banner), `POST/DELETE /v1/me/avatar` via `files` kind=avatar; erasure request + admin fulfill (anonymize, `MEMBERSHIP_ERASURE_PORT.terminateForErasure`, post-commit avatar soft-delete + session revoke with Logger). Catalog: `GET /v1/catalog/members` + `/:userId` with field mask (`domain/catalog-visibility.ts`), active membership + `showInCatalog` for listing; detail allows owner or admin via `canReadCatalogMember` (Q03 own history). Rating/history attached via `MEMBER_RATING_PORT` (no import of `rating`/`tournaments`). Specs: `0020`, `0021`, `0027`, `0030`.

## Venues / files (feature 31)

- Module `modules/files`: sole object storage client (S3 when `S3_ENDPOINT` set, else local `.data/files`). `POST /v1/files` (base64 JSON, `avatar` or `venue` kind), sharp EXIF strip + WebP, `GET …/url` and local `…/content`, soft delete.
- Module `modules/venues`: admin CRUD + archive; member `GET /v1/venues` with address. Spec: `docs/specs/0013-venues-files/index.md`.

## Observability / ops (feature 27)

- `infra/observability`: `X-Request-Id` middleware, `LOG_REDACT_PATHS` on JSON `ConsoleLogger`, `DrainService.beginDrain()` armed from `main.api.ts` SIGTERM/SIGINT before `app.close()` (so `/ready` is 503 while the pool is still up), optional GlitchTip filter (`GLITCHTIP_DSN`), worker `QueueHealthService` push (`UPTIME_KUMA_PUSH_URL_QUEUE`).
- Demo seed (spec 0032): `pnpm --filter @lcc/server seed:demo` boots compiled Nest context; writes only via module application services (`DemoUsersService`, `MembershipService.ensureGrantedForDemo`, venues/events/tournaments/rating). Guard: `APP_ENV` must be explicitly `local` or `staging`. Fictional names only (`src/db/seed/demo/dataset.ts`). Re-seed refreshes published «Демо: ближайшая встреча» when `startAt` is already past. Staging UC smoke: `infra/scripts/staging-uc-smoke-setup.sql` + `staging-uc-smoke.mjs` (run in api container; Host `lcc-staging`).
- Health: `/live`, `/ready`, empty `/healthz` (Caddy maps public `/api/healthz`). Spec: `docs/specs/0031-ops-backups-monitoring/index.md`. Compose/Caddy/WAL-G/deploy under `infra/` and `docs/ops/`.
- `db/migrate.ts` takes `pg_advisory_lock(703100310031)` on the same client as Drizzle migrate (5 min `lock_timeout`); `infra/scripts/migrate.sh` runs it via the API image.

## Database

- Schema: `src/db/schema/` (Drizzle, owned by module files). Shared client: `DbModule` (`DB`, `DB_POOL`).
- Commands: `pnpm --filter @lcc/server db:generate` · `db:migrate` (needs `DATABASE_URL`, local default `localhost:5433`).
- Migrations live in `apps/server/drizzle/`. Forward only; rollback = restore from backup.
- UUID v7 via `newId()` in application code. Spec: `docs/specs/0002-data-model/index.md`.

See root `AGENTS.md` and spec `docs/specs/0001-stack-and-architecture/index.md` for the dependency map and forbidden patterns. `pnpm depcruise` must stay green.
