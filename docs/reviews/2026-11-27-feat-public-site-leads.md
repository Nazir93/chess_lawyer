# Review: публичный сайт и заявки интереса (feature 33 / spec 0012)

**Date**: 2026-11-27  
**Branch**: `feat/public-site-leads`  
**Verdict**: Accept with follow-ups (Q01/Q33 gates)

## Summary

Tracer bullet for W01–W03 + `leads` + A12 is in place: Astro static HTML with noindex until Q33, public POST with Origin/captcha/BR16, admin list/patch/invite, outbox notify and BR15 purge hooks. Gates `LEADS_PUBLIC_ENABLED` / `SITE_INDEXING` match open Q01/Q33.

## Majors (addressed or accepted risk)

1. **BR16 upsert vs contact quota** — fixed: existing contact skips per-contact daily incr so AC-3 opaque 202 upsert works after first submit.
2. **notifications must not import leads** — lead.created drained in notifications via auth admin lookup; invite.redeemed delete stays in leads consumer.
3. **Captcha bypass** — non-production only with token; production without SmartCaptcha key fails closed.

## Minors / follow-ups

- Lighthouse NFR15 not run in CI (manual verify checkbox).
- Draft legal copy until Q01/Q33; form off by default in `.env.example`.
- Admin invite deep-link UX is plain text of code/link (enough for A12 MVP).
- SmartCaptcha widget not embedded when client key empty (bypass path for local).

## Tests observed

- Unit: contact hash, transitions, leads.service, policy `leads.manage`.
- Live: `POST /v1/public/leads` → 202; bad Origin → 400; no bypass → 400; site build has H1 + noindex.
- `pnpm depcruise` clean; server/admin tsc green; Astro build 5 pages.
