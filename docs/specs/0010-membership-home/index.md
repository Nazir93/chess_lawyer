# 0010. Членство и главная

**Date**: 2026-11-27
**Status**: Accepted

## Summary

При одобрении заявки в той же транзакции создаётся членство с уникальным номером `LCC-####` (Q13, BR13). Кандидат становится членом и видит S06: приветствие, номер, статус (почётное членство поверх роли), нижнюю навигацию и шапку с колокольчиком. Блоки ближайшего мероприятия, рейтинга, итогов и объявлений показаны пустыми до фич 12, 23 и 25. В админке A04 появляется базовая карточка участника.

## Requirements

**User stories**:

- Как администратор, одобряя заявку, я атомарно выдаю членский номер и открываю закрытый доступ.
- Как новый член, я вижу главную с именем, номером и статусом в Mini App и в PWA.
- Как администратор, я открываю базовую карточку участника в A04 (номер, статус, имя).

**Acceptance criteria**:

- **AC-1**: `POST /v1/admin/applications/:id/approve` в **одной** DB txn: `applications.status → approved` (RETURNING) **и** `INSERT memberships` с `number` из `membership_number_seq` через `formatMembershipNumber` (Q13/BR13: `LCC-` + pad 4, после 9999 ширина растёт). Unique на `user_id` и `number`. При гонке второго approve / уже есть membership → без второй строки; повторный approve на уже `approved` → `application_invalid_transition` (как сейчас). Аудит `APPLICATION_APPROVE` + `MEMBERSHIP_GRANT` в той же txn. Outbox `application.approved` как в 0009.
- **AC-2**: После успешного approve `GET /v1/me` → `base=member`, `membershipStatus=active`, `membershipNumber` вида `LCC-0001` (не null). Principal больше не держит «approved без membership» как candidate для этого user. Оба клиента (Mini App / PWA) получают закрытый доступ по матрице 3.2 для `member`.
- **AC-3**: Номер **никогда** не переиспользуется; два параллельных approve разных users получают разные номера; формат из settings BR13 (`prefix`, `pad`) через публичный API `settings`, fallback `LCC-` / `4`. Sequence `nextval` только внутри txn grant.
- **AC-4**: В той же txn после grant `applications` вызывает публичный API `profiles.ensureMemberProfile`: `display_name` из `candidateData.fullName`, опционально `about` / `profession` из заявки, без лишних ПДн. Если профиль уже есть — не затирает непустые поля владельца (merge only empty). `membership` **не** импортирует `profiles` (иначе цикл с `profiles→membership`).
- **AC-5**: `GET /v1/home` (app, `base=member` или active membership): DTO главной (Feature design). Секции `nextEvent`, `myRating`, `recentResults`, `announcements` в этой фиче всегда empty stubs (null / `[]` + `emptyReason`). Имя для приветствия: `profiles.display_name` (fallback membership number). `honorary=true` → UI статус «Почётный член» поверх роли.
- **AC-6**: Web S06: шапка (имя/статус + колокольчик placeholder без центра уведомлений), нижняя навигация (Главная · Мероприятия · Рейтинг · Профиль — пункты кроме Главной ведут на «скоро» / disabled stub), блоки пустых секций из AC-5. После approve S05 показывает CTA «На главную». Один код для Mini App и PWA.
- **AC-7**: Admin A04: `GET /v1/admin/members` (cursor, filter status) и `GET /v1/admin/members/:id` — базовая карточка: number, status, type, honorary, startDate, displayName, userId. Права `members.read` (admin/superadmin). Без редактирования статуса (фича 20) и без экспорта (фича 26).
- **AC-8**: Domain/unit: format number (pad + expand); service live: approve → membership + me=member; concurrent two users; reject path **не** создаёт membership. Typecheck + depcruise green. Карта 0001: `applications` → добавить `profiles` (уже используется в 0009).

## Decision

**Chosen option**: Membership module owns grants; applications.approve calls `membership.grantOnApprove` then `profiles.ensureMemberProfile` inside the existing transition txn (orchestration in applications avoids membership↔profiles cycle); home is a thin read DTO with empty section stubs; rating row deferred to feature 22/23 (S06 rating block stays empty).

**Implementation skills**: `tdd` · `nestjs-feature` · `nestjs-data` · `nestjs-testing` · `telegram-miniapps`

## Feature design

### Data model (existing tables, no migration Assumed)

| Table                   | Use                                                              |
| ----------------------- | ---------------------------------------------------------------- |
| `memberships`           | insert on approve; `type=regular`, `honorary=false` default      |
| `membership_number_seq` | `nextval` in grant txn                                           |
| `profiles`              | ensure display_name via profiles public API                      |
| `applications`          | status approved (unchanged schema); grant hooked from decide     |
| `member_ratings`        | **not** written here (rating owns writes; empty S06 until 22/23) |

### Cross module grant seam

```
applications.decide(approve)
  └─ store.transition(..., after: async (tx, app) => {
       const m = await membership.grantOnApprove({ userId, applicationId, tx, actorId })
       await profiles.ensureMemberProfile({ userId, displayName, about?, profession?, tx })
       await audit APPLICATION_APPROVE (+ MEMBERSHIP_GRANT inside grant)
     })
```

`grantOnApprove`:

1. If membership for `userId` exists → return existing (idempotent; should not happen on first approve due RETURNING).
2. `nextval('membership_number_seq')` → `formatMembershipNumber(seq, prefix, pad)` from BR13.
3. `INSERT memberships` (`id` UUID v7, `startDate=today UTC date`, `status=active`).
4. Audit `MEMBERSHIP_GRANT` metadata `{ membershipId, number, applicationId }` (no full candidateData).

**Depcruise / 0001 map update** (this feature):

| Module         | May import (additions)         |
| -------------- | ------------------------------ |
| `applications` | `profiles` (document existing) |

`membership` does **not** import `profiles` or `applications` (no cycle): grant is pushed from applications.

### API

| Endpoint                            | Auth                       | Notes                        |
| ----------------------------------- | -------------------------- | ---------------------------- |
| `POST .../applications/:id/approve` | review (changed behaviour) | now grants membership (AC-1) |
| `GET /v1/home`                      | app + member               | S06 DTO                      |
| `GET /v1/admin/members`             | members.read               | list + cursor                |
| `GET /v1/admin/members/:id`         | members.read               | detail card                  |

**MeResponse** (extend, additive):

```ts
{
  // existing fields…
  displayName: string | null,
  honorary: boolean | null, // null when no membership
}
```

**HomeResponse**:

```ts
{
  displayName: string,
  membershipNumber: string,
  membershipStatus: "active" | "suspended" | "terminated",
  honorary: boolean,
  sections: {
    nextEvent: null,
    myRating: null,
    recentResults: null,
    announcements: [],
  }
}
```

Admin member list item: `id, number, status, honorary, displayName, startDate`.
Admin detail: list fields + `type`, `userId`, `endDate`.

### Error codes

| Code                         | HTTP | When                    |
| ---------------------------- | ---- | ----------------------- |
| `membership_not_found`       | 404  | admin detail missing    |
| `home_forbidden`             | 403  | non member hits `/home` |
| (existing application codes) |      | approve races unchanged |

### Value sourcing

| Action           | Value      | Source                                    |
| ---------------- | ---------- | ----------------------------------------- |
| number           | `LCC-####` | seq + BR13 via settings                   |
| startDate        | date       | `new Date()` UTC calendar date            |
| displayName seed | string     | `candidateData.fullName` at approve       |
| home sections    | empty      | hardcoded stubs until features 12/23/25   |
| honorary label   | UI string  | i18n `membership.honorary` when flag true |

### Key invariants

- Approve without membership row is impossible after this feature (txn).
- One membership per user; numbers unique and never reused.
- Membership module is sole writer of `memberships`.
- Rating ledger / `member_ratings` not touched.
- Suspended/terminated still resolve via existing principal rules (feature 20 edits status later).

### Security model

- Server RBAC; A04 read only for admin/superadmin.
- Home only for active member (suspended → restricted_visitor, no S06 club home; show existing restricted UX).
- No PII beyond display name / number on list.

### Configuration required

- BR13 already seeded (`prefix`, `pad`).

### UI

- **S06**: refs 04/05/12 structure without city/stories; empty section copy from i18n.
- **Nav**: bottom tabs + header bell (non functional → toast/soon).
- **S05**: CTA to home when `approved` and me.base becomes member (reload me after approve path is admin side; candidate polls/refreshes me).
- **A04**: list + detail; phone OK; nav item live.

### Critical test scenarios

| Scenario                                             | AC     |
| ---------------------------------------------------- | ------ |
| Approve → membership + me.member + number LCC-0001   | AC-1–3 |
| Two parallel approves different users → two numbers  | AC-3   |
| Reject → no membership                               | AC-8   |
| Profile display_name seeded; second grant no clobber | AC-4   |
| GET /home member OK; visitor 403                     | AC-5   |
| Honorary flag surfaces on home/me                    | AC-5   |
| Admin list/detail                                    | AC-7   |

## Build plan

1. [x] Domain `formatMembershipNumber` already in `db/`; BR13 reader + grant domain tests → **AC-3**
2. [x] `membership` store/service `grantOnApprove` + audit; `profiles.ensureMemberProfile` → **AC-1**, **AC-4**
3. [x] Wire applications.decide approve → grant + profile seed in txn; live test approve→member → **AC-1**, **AC-2**, **AC-8**
4. [x] `GET /v1/home` + MeResponse `displayName`/`honorary` + contracts → **AC-5**
5. [x] Admin members HTTP + A04 UI → **AC-7**
6. [x] Web S06 shell + nav + S05 CTA + i18n; update 0001 dep map → **AC-6**, **AC-8**

## Consequences

**Positive**: UC01 closed through club home; no approved without number; Q13 closed; empty sections keep Tracer Bullet thin.

**Negative / tradeoffs**: applications→membership coupling on approve; profile seed is best effort merge; rating starts empty until 22/23.

**Neutral**: Bell and secondary tabs are stubs until later features.

## Follow-up

- [ ] Feature 11: Telegram notify on approve (outbox already emitted).
- [ ] Feature 12/23/25: fill home sections.
- [ ] Feature 20: suspend/terminate + chat removal (Q14).
- [ ] Feature 22: create `member_ratings` 1200 on first rated path or dedicated grant hook.
- [ ] Optional: honorary grant UI in A04.

## Rationale

See [rationale.md](./rationale.md).
