# 0028. Дашборд администратора (A02)

**Date**: 2026-11-28
**Status**: Accepted

## Summary

Первый экран админки показывает, что требует действий, и сводные цифры по клубу. Один запрос `GET /v1/admin/dashboard` собирает данные из уже существующих модулей без новых таблиц. Админ видит полный обзор; организатор только свои мероприятия. Порог «заявка ждёт слишком долго» берётся из settings (BR18, по умолчанию 3 суток).

## Requirements

**User stories**:

- Как администратор, я открываю дашборд и сразу вижу очередь действий и KPI, совпадающие с разделами A03–A08.
- Как организатор, я вижу только свои мероприятия и связанные с ними действия, без чужих ПДн и клубных KPI.

**Acceptance criteria**:

- **AC-1**: `GET /v1/admin/dashboard` с `Cache-Control: no-store`. Один `now` на запрос передаётся во все helpers. Для `admin`/`superadmin` (global): `kpis` (`activeMembers`, `applicationsInReview`, `upcomingEvents`, `openRegistrations`, `actionQueueSize`), `actions[]` (≤20), `upcomingEvents[]` (≤5 ближайших с `status ∈ {published, registration_closed}` и `startAt >= now`). Policy: `AdminDashboardPolicy` action `dashboard` — `client==="admin"` и (global admin|superadmin **или** любой event-scoped organizer). Admin/superadmin всегда полный payload (precedence over organizer grants).
- **AC-2**: `actions[]` item: `kind`, `id`, `eventId` (nullable; set for tournament kinds), `title`, `createdAt`, `hrefHint`, `severity` (`warning`|`info`). Kinds: `application_stale` | `lead_new` | `tournament_awaiting_publish` | `tournament_awaiting_submit`. Admin queue uses first three; organizer queue uses the two tournament kinds only.
  - **Field table**:

| kind                          | id             | eventId  | title                                       | createdAt                                                          | hrefHint            | severity                          |
| ----------------------------- | -------------- | -------- | ------------------------------------------- | ------------------------------------------------------------------ | ------------------- | --------------------------------- |
| `application_stale`           | application id | null     | same display name as A03 list (no contacts) | `submittedAt`                                                      | `applications`      | `warning`                         |
| `lead_new`                    | lead id        | null     | same name label as A12 list (not contact)   | `leads.createdAt`                                                  | `leads`             | `info`                            |
| `tournament_awaiting_publish` | tournament id  | event id | event title                                 | `tournaments.createdAt` (approx queue time; no submittedAt column) | `results:{eventId}` | admin `warning`; organizer `info` |
| `tournament_awaiting_submit`  | tournament id  | event id | event title                                 | `tournaments.createdAt`                                            | `results:{eventId}` | `info`                            |

- **Rules**: `application_stale` = status **`submitted` only** and `submittedAt < now − BR18.days` (`needs_info` stays in KPI, not in queue). `lead_new` = status `new`. `tournament_awaiting_publish` = tournament `submitted` and event **not** `cancelled`. `tournament_awaiting_submit` = tournament `draft`, event status ∈ `{published, registration_closed, completed}`, `startAt <= now`, event not `cancelled` (results due).
- **Sort**: tier1 = `application_stale` ∪ `tournament_awaiting_publish` by `createdAt` asc then `id` asc; tier2 = `lead_new` same. Organizer: `tournament_awaiting_publish` then `tournament_awaiting_submit`, each by `createdAt` asc, `id` asc. Merge sources (each may return top 20 + full count), then slice to 20.
- **AC-3**: KPI match live section filters at request `now`: `activeMembers` = count memberships `active`; `applicationsInReview` = count `submitted`|`needs_info`; `upcomingEvents` = count events `published`|`registration_closed` ∧ `startAt >= now`; `openRegistrations` = count registrations `registered`|`offered` on those events; `actionQueueSize` = full admin queue size before slice (not `actions.length`). `upcomingEvents[].registeredCount` = `registered`|`offered` for that event. Read-skew between COUNTs accepted (no single DB snapshot required).
- **AC-4**: Viewer with **only** organizer grants (no global admin/superadmin): `kpis` = null; top-level `actionQueueSize` = full organizer queue size before slice; `actions` / `upcomingEvents` scoped to `eventId ∈` organizer grants from `access` (list grant event ids); no applications/leads/global members. Zero grants → empty lists, `actionQueueSize: 0`, 200. Admin login/MFA/`GET /v1/admin/session` must admit organizer-only users on `client=admin` (extends feature 7 gate for this surface; Mini App check-in stays unchanged).
- **AC-5**: BR18 `{ days: 3 }` in TZ table + `brValueSchemas` + seed + seed test; dashboard reads only via `settings.getBusinessRule('BR18')` (throw → 503, no code default). No new tables. Dependency failure: `Promise.all` catch → `ServiceUnavailableException` code `dashboard_unavailable` (log real error + request id, no leak). Empty queue → 200 + empty UI. Default admin throttle applies; no new rate-limit env.
- **AC-6**: Admin UI: nav «Дашборд» first, default after login; KPI tiles (hidden when `kpis===null`) + actions list (links via hrefHint → A03/A12/A08) + upcoming block (row opens `events:{id}`); 503 must not sign the user out (nav stays usable). i18n; `pnpm contracts:openapi`; typecheck/depcruise green.

## Decision

**Chosen option**: Facade в модуле `admin`: один `GET /v1/admin/dashboard`, агрегация через публичные API `membership` / `applications` / `leads` / `events` / `tournaments` / `access` + `settings` (BR18). Без материализации и без склейки на клиенте.

**Assumed**:

- «Новые leads» = status `new`.
- `tournaments.createdAt` as approximate queue time (no schema change for submittedAt).
- `hrefHint` keys: `applications`, `leads`, `results:{eventId}`; upcoming rows use `events:{eventId}`.
- All-or-nothing 503; other admin sections remain reachable.
- Seq scan on `(status, submittedAt)` acceptable at club scale.
- Admin app has no service worker caching API (confirm; do not add SW for admin).
- Organizer on admin client requires **active membership** (club roles attach only for active members); suspended/terminated organizers lose Mini App check-in and admin dashboard access via principal, not via dangling grants.
- Organizer nav is dashboard + events + results; tournament submit/read uses `adminSession` + matrix `tournaments.submitResults`; publish stays admin-only.

**Implementation skills**: `nestjs-feature` · `nestjs-auth`

## Feature design

### Data model sketch

No new tables. Contracts Zod:

`AdminDashboardActionSchema`, `AdminDashboardKpisSchema`, `AdminDashboardUpcomingSchema`, `AdminDashboardResponseSchema` (`kpis` nullable; top-level `actionQueueSize` always present).

BR18 in `business_rules`: `{ days: number }` seed 3. Document in `docs/product/tz.md` §4 as proposal from ТЗ §8 «дольше 3 дней».

### API surface

| Endpoint              | Method | Key inputs | Key outputs              | Auth                                   | Key errors                            |
| --------------------- | ------ | ---------- | ------------------------ | -------------------------------------- | ------------------------------------- |
| `/v1/admin/dashboard` | GET    | —          | `AdminDashboardResponse` | admin session + `AdminDashboardPolicy` | 401, 403, 503 `dashboard_unavailable` |

### Value sourcing

| Action                      | Value      | Source                                                                    |
| --------------------------- | ---------- | ------------------------------------------------------------------------- |
| KPI activeMembers           | count      | `MembershipService.countActive()`                                         |
| KPI applicationsInReview    | count      | `ApplicationsService.countInReview()`                                     |
| KPI upcomingEvents          | count      | `EventsService.countUpcomingDashboard(now)`                               |
| KPI openRegistrations       | count      | `EventsService.countOpenRegistrationsUpcoming(now)`                       |
| actionQueueSize             | count      | full merged queue before slice                                            |
| application_stale           | action row | `ApplicationsService.listStaleSubmitted(now, br18.days, limit)`           |
| lead_new                    | action row | `LeadsService.listNewForDashboard(limit)`                                 |
| tournament_awaiting_publish | action row | `TournamentsService.listSubmittedForDashboard(eventIds\|null, limit)`     |
| tournament_awaiting_submit  | action row | `TournamentsService.listDraftDueForDashboard(eventIds, now, limit)`       |
| upcomingEvents              | rows       | `EventsService.listUpcomingDashboard(now, eventIds\|null, 5)`             |
| registeredCount             | count      | same status filter as openRegistrations                                   |
| organizer event ids         | uuid[]     | `access` public helper listing event-scoped organizer grants for `userId` |
| BR18.days                   | number     | `SettingsService.getBusinessRule('BR18')`                                 |

### Module edges (patch 0001)

| Module  | May depend on                                                                                |
| ------- | -------------------------------------------------------------------------------------------- |
| `admin` | `access`, `auth`, `membership`, `applications`, `leads`, `events`, `tournaments`, `settings` |

Named helpers above are additive public exports; no foreign-table writes from `admin`.

### Key invariants

- Dashboard never writes.
- Organizer response never includes applications, leads, or global membership KPIs.
- Admin/superadmin payload ignores organizer scoping.

### Security model

- Session `__Host-lcc_admin` + MFA (feature 7), extended so organizer-only principals may hold admin-client sessions.
- `AdminDashboardPolicy.dashboard`: `client==="admin"` ∧ (global admin|superadmin ∨ ≥1 organizer event grant).
- Existing `AdminClientPolicy.adminSurface` for other `/v1/admin/*` stays admin/superadmin-only unless a route opts into organizer (dashboard only in this feature).
- RBAC on server; titles only as already shown in A03/A12/A08.

### Configuration required

- No new env vars.
- **BR18** `{ days: 3 }` seed + TZ row.

### Failure & edge cases

- Empty queue → `actions: []`, `actionQueueSize: 0`.
- Organizer zero grants → empty lists.
- Settings/BR18 throw or module throw → 503 `dashboard_unavailable`.
- Cancelled events excluded from tournament actions.

### Critical tests

| Scenario                                                                      | AC         |
| ----------------------------------------------------------------------------- | ---------- |
| Admin KPIs match seeded counts                                                | AC-1, AC-3 |
| Stale submitted appears; fresh submitted and needs_info do not in queue       | AC-2, AC-5 |
| Sort tiers + id tie-break                                                     | AC-2       |
| Organizer: kpis null, only own events, no leads; admin+organizer = full admin | AC-4       |
| Module throw → 503; BR18 missing → 503                                        | AC-5       |
| Shell default dashboard; organizer UI without KPI; 503 keeps session          | AC-6       |

## Build plan

1. [x] BR18 in tz.md + schema/seed/test; 0001 admin deps; contracts + OpenAPI → **AC-1**, **AC-5**
2. [x] `AdminDashboardPolicy` + organizer-capable admin session gate; module helpers + `AdminDashboardService` + `GET /v1/admin/dashboard` → **AC-1**–**AC-5**
3. [x] Admin UI Dashboard + nav default + i18n → **AC-6**
4. [x] Tests: stale threshold, sort, organizer scope, admin precedence, 503 → **AC-2**, **AC-4**, **AC-5**

## Consequences

**Positive**: One place to see work; numbers stay honest; organizer least privilege; BR18 editable later in feature 26.

**Negative / tradeoffs**: Extends admin auth surface for organizers; all-or-nothing 503; approximate tournament queue time via `createdAt`.

## Follow-up

- [ ] Soft/partial degrade widgets if scale grows
- [ ] Deep links into filtered A03/A12 lists
- [ ] Optional `tournaments.submittedAt` if publish SLA becomes important
- [ ] Index `(status, submitted_at)` on applications if counts grow

## Rationale

See [rationale.md](./rationale.md).
