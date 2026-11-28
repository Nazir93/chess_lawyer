# Rationale: 0019 notification center

## Context

Feature 16 writes `in_app` rows. S16 and TZ API `GET /v1/notifications` + `POST …/read` are still missing. Scope requires unread badge, empty state, owner-only access, and no SW caching of private API.

## Options considered

### Option 1: Client reads all channels

Would mix bot delivery rows into the inbox. Rejected.

### Option 2: in_app only inbox (chosen)

Matches TZ «в приложении» channel and keeps bot/push as delivery mechanics.

## Rationale

Option 2 aligns with the existing dual-row write pattern and keeps the list simple for Mini App and PWA.
