# Rationale: 0012 Public site and leads

## Context

Slice 1 needs the public entry of UC01: a stranger finds the club, leaves an interest lead, an admin issues a named invite, then the person joins via Mini App or PWA. Stack already chose Astro static + Nest `leads` module shell and the `leads` table. Q01 (PD operator) and Q33 (site copy/assets) are still open, so the build must ship the path with safe gates rather than wait forever or invent legal texts.

## Options considered

### Option 1: Wait for Q01 and Q33 before any site work

**Pros**: No placeholder legal risk; real SEO from day one.

**Cons**: Blocks the whole joining demo; contradicts scope order and plan for customer.

### Option 2: Ship site + leads with feature flags and draft copy (chosen)

**Pros**: Tracer bullet complete; staging can flip flags when answers arrive; noindex and disabled POST protect against premature public collection.

**Cons**: Draft copy and placeholder operator until customer answers.

### Option 3: Only static brochure without form until Q01

**Pros**: Safer legally.

**Cons**: No A12 path; weaker end to end demo for stage 1.

## Rationale

Option 2 matches 0004 (`LEADS_PUBLIC_ENABLED`), open-questions Q32/Q33, and TZ 5.2. Captcha and BR16 reuse the Valkey rate pattern from access. Invites stay the sole issuer of invite codes; leads only orchestrates. Notifications remains the only Bot API sender.

## References

- TZ 5.2 W01–W03, A12, BR15–BR16, NFR15, `POST /v1/public/leads`
- Specs 0001 (Astro/site routing), 0002 (`leads` table), 0004 (leads flag, BR16 IP)
- open-questions Q01, Q32, Q33
