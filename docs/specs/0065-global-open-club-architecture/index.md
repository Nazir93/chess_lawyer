# 0065. Global open club architecture

**Date**: 2026-12-12 (updated 2026-12-14)  
**Status**: In Progress  
**Authorized by**: customer decisions 2026-12-12 (one club worldwide, 1M, residency RU/EU/Global, RU+EN, Telegram+email); Q34/Q37 decided and Q35/Q36 Assumed 2026-12-14  
**Supersedes (partially)**: scale and geography assumptions in [0001](../0001-stack-and-architecture/index.md) (Moscow invite club ≤1k, RU only, Telegram only, Russian UI)

## Summary

Lawyer Chess Club stays **one club**, not a multi club platform, but opens to members worldwide. We plan for about **one million** users. Personal data sits in the member’s region: Russia (152 FZ), European Union (GDPR), or a global region for everyone else. The product speaks **Russian and English** first. People sign in with **Telegram or email**, and can link both to one account.

This spec is the umbrella. Child features 66–72 in scope do the detailed design. Do not build them until 65 is accepted and each child has its own spec.

## Requirements

**User stories**:

- As a lawyer abroad, I want to join the same club and use the app in English so that geography is not a barrier.
- As a member in the EU, I want my personal data stored under GDPR rules so that my rights are respected.
- As a member who cannot use Telegram, I want email sign in so that I can still reach the club.
- As an operator, I want one club and one admin panel so that we do not run many tenants.

**Acceptance criteria**:

- **AC-1**: Product shape is single club (single membership domain, single rating ladder, single admin). No club_id multi tenancy in v1 global.
- **AC-2**: Target capacity documented: up to 1M registered users; peak and DAU assumptions written in rationale; design does not require rewriting modules for that order of magnitude.
- **AC-3**: Every user has a `residency` of `ru` | `eu` | `global`; PII reads and writes stay inside that plane.
- **AC-4**: Auth supports Telegram and email as first class factors; one `users` row can hold both identities when linked.
- **AC-5**: Clients ship RU and EN strings; language is user selectable; default follows client hints with RU fallback.
- **AC-6**: Spec 0001 module map remains the server cut; global work extends modules (`auth`, `profiles`, `files`, `notifications`, `settings`) rather than inventing a second monolith.
- **AC-7**: Join gate is open site application plus admin moderation (Q34 decided 2026-12-14); admin invites remain available; architecture does not hard code Moscow only copy in domain rules. Club audience stays lawyers / legal (Q37).

## Decision

### Product

- **One club, worldwide.** Not a SaaS for many clubs.
- **Membership gate (Q34):** open application from the public site plus admin moderation. Admin issued invites stay available. Geography alone does not block join.
- **Audience (Q37):** lawyers / legal professionals only (Lawyer Chess Club brand). Wider open membership is out of scope.
- **Pilot (feature 34)** can finish on the current RU staging stack in parallel. Global design and child specs do not wait for the act; live multi plane cutover still needs production hosts and legal sign off.

### Identity

- **Telegram** remains for Mini App and optional PWA.
- **Email** (magic link or one time code; provider chosen in feature 66) for PWA and people without Telegram.
- Linking: verified email and verified Telegram may bind to the same user; conflicts need a defined merge policy in 66.

### Data residency

| Plane    | Who                         | Law focus         |
| -------- | --------------------------- | ----------------- |
| `ru`     | Members choosing Russia     | 152 FZ            |
| `eu`     | Members choosing EU/EEA/UK* | GDPR              |
| `global` | Everyone else               | Contract + policy |

\*UK (Q35 Assumed 2026-12-14): store under plane `eu` until counsel confirms otherwise. Do not invent a fourth plane in v1.

Implementation options (pick in feature 69, not here): separate Postgres (+ object storage) per plane vs one cluster with strict row isolation and region pinned encryption. **Recommended default for 1M and real compliance:** separate databases and buckets per plane, one API edge that routes by residency cookie/claim after login.

### Scale (order of magnitude)

Assume not 1M concurrent. Typical club pattern: low daily active share, sharp peaks around event registration and live evenings. Design for:

- Horizontal `api` / `worker`
- Valkey + BullMQ stay; partition queues by plane if needed
- CDN for static web/admin/site
- Postgres primary per plane; read replicas when metrics demand
- Idempotent registration and outbox already in MVP: keep them

**Assumed load seed (Q36, 2026-12-14, for feature 70):** about 3–5% DAU of the registered base; event registration spikes briefly around 2–5k RPS; live evening traffic much lower than that spike. Replace with measured targets in feature 70.

### i18n

- Dictionaries already in `@lcc/i18n`: add `en` parity.
- Bot and email templates need EN variants (features 67, 72).
- Admin can stay RU first with EN follow up if ops are RU speaking; product default still EN capable.

### What we do not do in this stage

- Multi club / white label
- Phone OTP as a third auth (unless later)
- Moving all historical RU pilot data out of RU without legal review
- Online engine / anti cheat (still deferred)

## Build plan

1. ~~Ratify this umbrella with the customer (AC-1…7).~~ Done 2026-12-14 (Q34/Q37 decided; Q35/Q36 Assumed).
2. ~~Close or Assumed Q34 and Q35.~~ Done; Q36 Assumed for feature 70.
3. Run `/architect` per child feature 66–72 in order: 66 → 67 → 68 → 69 → 71 → 70 → 72 (compliance before hard scale cutover).
4. Keep [0001](../0001-stack-and-architecture/index.md) Global addendum pointing here until this umbrella is Accepted at feature 65 done.
5. Only then `/develop` children (no production multi plane cutover until hosts and counsel clear).

## Consequences

- Ops cost rises (three data planes).
- Auth and session code grow (email + link).
- Public site and policies become bilingual and region aware.
- MVP Telegram only paths remain valid inside Mini App.

## Follow-up

- Feature specs 66–72
- Ratify Q09 admin password (already Assumed) alongside email for admins if desired
- Production VPS/S3 still required for pilot act; global planes need EU and global hosts too

## Rationale

See [rationale.md](./rationale.md).
