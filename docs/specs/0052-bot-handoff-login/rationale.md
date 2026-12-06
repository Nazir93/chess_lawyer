# 0052 rationale

## Context

On staging sslip and some Telegram in app browsers, Mini App `initData` is empty even when the user opens the club from the bot. Local `DEV_SESSION` cannot run on staging. Members and admins were stuck outside the app. The club already verifies Telegram Login for PWA and initData for Mini App; a third path must not invent a new identity, only recover the same `telegram_id` session.

## Options considered

### Option 1: Signed bot handoff (chosen)

Bot issues a short lived HMAC URL; Mini App posts the token; server verifies and signs in.

**Pros**: Works when WebApp SDK fails; reuses bot token as HMAC key; no new secret layout.

**Cons**: Link can leak in chat history; needs one time consume and short TTL.

### Option 2: Force Telegram Login widget inside Mini App shell

**Pros**: One verified Telegram path.

**Cons**: Widget UX is awkward inside Mini App; still fails when the shell blocks third party scripts.

### Option 3: Long lived opaque invite style codes

**Pros**: Simple paste UX.

**Cons**: Looks like a second invite system; higher abuse risk without Telegram binding.

## Rationale

Option 1 matches how the club already trusts the bot token for Telegram crypto, keeps identity as `telegram_id`, and unblocks staging without `DEV_SESSION`. One time Valkey consume closes the replay window that a bare HMAC TTL would leave open.

## References

- Specs 0001, 0006 (miniapp auth), 0029 (PWA Telegram Login)
- Feature 34 pilot / staging blockers
- Telegram Bot API inline URL buttons vs `web_app` buttons
