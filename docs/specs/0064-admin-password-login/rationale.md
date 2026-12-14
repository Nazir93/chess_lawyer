# Rationale: 0064 admin password login

## Context

Telegram Login Widget on `https://admin.lawyerchess.com` returns **Bot domain invalid**. BotFather `/setdomain` is flaky for the operator; Mini App domain `app.lawyerchess.com` works but does not cover the admin host. The club owner asked for admin entry without Telegram login.

## Options considered

1. Keep fixing BotFather domain only — blocked ops, no product change.
2. Admin handoff link from the bot (still Telegram, no widget) — still Telegram-dependent.
3. **Password + existing MFA** — unblocks admin SPA; keeps RBAC on `users` / roles.

## Rationale

Option 3 matches the request and reuses MFA already shipped in 0007. Assumed until Q09 is formally updated.
