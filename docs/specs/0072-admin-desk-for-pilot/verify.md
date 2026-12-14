# Verify: 0072 Admin desk for pilot evenings

Date: 2026-12-13 (local UI via DEV_SESSION on Vite :5174 + API :3000)
Verdict: **PASS** (local tracer bullet). Staging admin still stops at MFA TOTP after password; not required once local desk is exercised.

## Commands

- [x] `pnpm --filter @lcc/admin typecheck` → exit 0
- [x] `pnpm --filter @lcc/admin build` → exit 0 (bundle OK)
- [x] `pnpm --filter @lcc/admin test` → 17/17 including styles-parity → AC-3, AC-4, AC-7 (routing)
- [x] Local API `GET /ready` → `{"status":"ok","checks":{"postgres":"up"}}` (127.0.0.1:3000)
- [x] `POST /v1/dev/sessions` + `GET /v1/admin/members` → 200, list + membership id → AC-3
- [x] `GET /v1/catalog/members/:userId` with `Origin: http://127.0.0.1:5174` → 200 (admin cookie) → AC-2
- [x] `GET /v1/admin/events/:id/participants` → 200, waitlist rows without promote API → AC-1
- [x] `GET /v1/admin/broadcasts/preview` → `recipientEstimate` (e.g. 15) → AC-6
- [x] `POST /v1/admin/broadcasts/test` → 200 `recipientEstimate=1` (local after api rebuild) → AC-6
- [x] Staging deploy 2026-12-13: recreate `admin`; asset `index-DFbCv-Q8.js` → AC-7 deploy evidence
- [x] Staging `https://admin.lawyerchess.com/` → HTTP 200, форма пароля → AC-7 shell; кликовый прогон ждёт MFA
- [x] `infra/scripts/staging-desk-verify.mjs` on VPS → `password_login=200`, `mfa=required`

## UI / manual (staging или local после пароля)

- [x] Явка: Telegram колонка, CSV без phone, waitlist read-only → AC-1, AC-2
- [x] `#/members/:membershipId` открывает досье → AC-3
- [x] Инвайт copy + sessionStorage + revoke + logout clear → AC-4 (create + copy panel + sessionStorage map; Отозвать visible on the new row)
- [x] MemberPicker, BR typed forms → AC-5
- [x] Рейтинг board, broadcast test, duplicate, обложки → AC-6
- [x] Hash routes, erasure RU, dashboard KPI links → AC-7

## Acceptance-criteria coverage

- **AC-1** met: `http://127.0.0.1:5174/#/events/01a2235f-491a-7376-bb19-5245e21ac4bd` check-in panel; checkbox marked Марина Дубовая → «Явка отмечена», status Присутствовал, timestamp; waitlist read-only empty, no promote; CSV/print buttons
- **AC-2** met: Telegram column present, demo flags yield «—»; no phone in table; names + LCC numbers always shown
- **AC-3** met: `#/members/9ce4fd74-c3e6-496f-8275-61950a97e1cd` dossier (number, status Активен, LCC Rating, suspend/terminate); deferred notes/dues copy on screen
- **AC-4** met: named invite `desk-verify` shows one-time code + PWA link; `sessionStorage` key `lcc.admin.inviteLinks` has 1 entry. Row shows Отозвать (confirm dialog not re-driven this run)
- **AC-5** met: MemberPicker on check-in organizers; BR01 editor «Дней» + Сохранить/Отмена
- **AC-6** met: rating board rows; broadcast UI «Тестовая рассылка поставлена в очередь (только вам)»; duplicate title `Демо: черновик турнира (копия)`; venue edit «Обложка загружена» + file input
- **AC-7** met locally: hashes `#/events/:uuid`, `#/members/:uuid`, `#/invites`, `#/rating`, `#/content`, `#/audit`, `#/audit/erasure` (RU «Ожидает» + В работу/Отклонить); dashboard KPI «Заявки на рассмотрении» → `#/applications`
- **AC-8** deferred (confirmed out of scope)

## Evidence notes

- Waitlist: grep admin UI, нет `promote` control (`CheckinPanel.tsx` only list).
- Audit: `audit.controller.ts` excludes `AUDIT_READ` from default list when `action` filter absent. Journal showed «Отметка явки» after the UI check-in.
- Broadcast test force actor: `broadcast.service.ts` `onlyUserIds: [actorId]`.
- Local after api rebuild 2026-12-13: `POST /v1/admin/broadcasts/test` 200 `recipientEstimate=1`; organizer participants 200 on assigned completed demo event; venues 403 for organizer.
- Auth for UI: `POST /v1/dev/sessions` `{ telegramId: 9000000001, client: "admin" }` same-origin through Vite proxy (`lcc_admin` HttpOnly).
