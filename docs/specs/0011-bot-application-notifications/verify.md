# 0011 Verify: Бот и уведомления о заявке

## API / worker

1. POST webhook without secret → 401; with secret + unique update_id → 200; replay same id → 200 once handled.
2. /start as visitor / candidate / member (fixtures) → distinct copy + web_app button where required.
3. Approve application → outbox drained → `notifications` bot+in_app sent (or mocked send) with idempotent key.

## Manual

- BotFather Menu Button opens APP_ORIGIN.
- Candidate phone receives approve/needs_info text without form PII.
