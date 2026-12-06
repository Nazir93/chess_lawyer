# 0019. Центр уведомлений в приложении (S16)

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Член и кандидат открывают колокольчик и видят свои `in_app` уведомления: список, непрочитанные, отметка прочитанного, переход к объекту (заявка или мероприятие). Сервер отдаёт только строки текущего `userId`. Ответы с `Cache-Control: no-store`. UI empty state; баннер push в PWA остаётся заглушкой до фичи 30.

## Requirements

**User stories**:

- Как член или кандидат, я вижу историю уведомлений и счётчик непрочитанных на колокольчике.
- Как пользователь, я отмечаю прочитанными одно или все и перехожу к связанному объекту.
- Как система, я не отдаю чужие уведомления и не кэширую список в service worker.

**Acceptance criteria**:

- **AC-1**: `GET /v1/notifications?limit=&cursor=` for authenticated non-anonymous user. Returns only `channel=in_app` rows for `userId`, newest first. Body: `{ items: [{ id, template, title, body, link, readAt, createdAt }], unreadCount, nextCursor }`. Headers `Cache-Control: no-store`.
- **AC-2**: `POST /v1/notifications/read` `{ ids?: uuid[] }` — if `ids` omitted, mark all unread for user; else only owned ids. Idempotent. Returns `{ marked: number }`.
- **AC-3**: Policy `notifications.readOwn`: any principal with `userId` except anonymous/blocked. Service always filters `WHERE user_id = :me`.
- **AC-4**: Link Assumed from template/payload: `application.*` → `{ kind: "application" }`; event/registration/seat_offer/reminder → `{ kind: "event", eventId }` when known; else `null`. Title/body from i18n-backed server copy (same gist as bot text, no PII).
- **AC-5**: Web S16: bell opens inbox; unread badge; tap marks read + navigates (events detail / application status); empty state copy; PWA push banner stub «скоро» only. `runtimeCaching` stays empty for API.
- **AC-6**: Domain/unit tests for mark-read ownership filter; contracts; typecheck/depcruise green.

## Decision

**Chosen option**: Keep ownership in `notifications` module (list + mark read). Enrich `NotifyDispatch` payload with `eventId` / `applicationId` / `link` so inbox does not re-parse outbox. No admin inbox in this feature.

**Implementation skills**: `nestjs-feature` · `tdd` · `telegram-miniapps`

## Feature design

### API

| Endpoint                      | Auth                  |
| ----------------------------- | --------------------- |
| `GET /v1/notifications`       | notifications.readOwn |
| `POST /v1/notifications/read` | notifications.readOwn |

### Value sourcing

| Value       | Source                                              |
| ----------- | --------------------------------------------------- |
| items       | `notifications` where channel=in_app and user_id=me |
| unreadCount | count read_at is null for same filter               |
| title/body  | derive from template + payload.text / event title   |

### Critical tests

| Scenario                            | AC         |
| ----------------------------------- | ---------- |
| Other user ids ignored on mark read | AC-2, AC-3 |
| List excludes bot/push channels     | AC-1       |

## Build plan

1. [x] Policy + contracts + store list/mark + dispatch link fields → **AC-1**–**AC-4**
2. [x] HTTP controllers Cache-Control → **AC-1**
3. [x] Web S16 inbox + bell badge + i18n → **AC-5**, **AC-6**

## Consequences

**Positive**: Closes S16 inbox path; feature 30 can attach push without changing list API.

**Negative / tradeoffs**: Deep links to tournament results deferred (no feature 21 yet); push banner stub.

## Follow-up

- [ ] Feature 30 real push opt-in banner
- [ ] Results deep links after tournaments

## Rationale

See [rationale.md](./rationale.md).
