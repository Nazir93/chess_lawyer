# Rationale: 0024 web push

## Context

TZ §8 and P03 require VAPID Web Push as an optional PWA channel. Schema already has `push_subscriptions` and channel `push`. Logout already unsubscribes locally.

## Options considered

### Option 1: Third-party push SaaS

Extra vendor and PDn transfer.

### Option 2: First-party `web-push` + existing notifications module (chosen)

Fits module ownership; secrets stay in env; reuses NotifyDispatch idempotency.

## Rationale

Option 2 matches the architecture map and keeps bot as the primary channel.
