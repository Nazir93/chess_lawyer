# 0065. Global open club architecture

**Date**: 2026-12-12  
**Status**: Proposed  
**Authorized by**: customer decisions 2026-12-12 (one club worldwide, 1M, residency RU/EU/Global, RU+EN, Telegram+email)  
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
- **AC-7**: Invite or open join policy is explicit (see Q34); architecture does not hard code Moscow only copy in domain rules.

## Decision

### Product

- **One club, worldwide.** Not a SaaS for many clubs.
- **Membership gate:** still controlled by the club (invite and/or application). Exact gate is Q34. Geography alone does not block join.
- **Pilot (feature 34)** finishes on the current RU staging stack before global planes go live. Global is the next stage after (or overlapping only with non breaking prep).

### Identity

- **Telegram** remains for Mini App and optional PWA.
- **Email** (magic link or one time code; provider chosen in feature 66) for PWA and people without Telegram.
- Linking: verified email and verified Telegram may bind to the same user; conflicts need a defined merge policy in 66.

### Data residency

| Plane    | Who                         | Law focus         |
| -------- | --------------------------- | ----------------- |
| `ru`     | Members choosing Russia     | 152 FZ            |
| `eu`     | Members choosing EU/EEA/UK* | GDPR (confirm UK) |
| `global` | Everyone else               | Contract + policy |

\*UK placement: open sub question under Q35.

Implementation options (pick in feature 69, not here): separate Postgres (+ object storage) per plane vs one cluster with strict row isolation and region pinned encryption. **Recommended default for 1M and real compliance:** separate databases and buckets per plane, one API edge that routes by residency cookie/claim after login.

### Scale (order of magnitude)

Assume not 1M concurrent. Typical club pattern: low daily active share, sharp peaks around event registration and live evenings. Design for:

- Horizontal `api` / `worker`
- Valkey + BullMQ stay; partition queues by plane if needed
- CDN for static web/admin/site
- Postgres primary per plane; read replicas when metrics demand
- Idempotent registration and outbox already in MVP: keep them

Exact RPS/p95 live in feature 70.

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

1. Ratify this umbrella with the customer (AC-1…7).
2. Close or Assumed Q34 (join gate) and Q35 (UK plane).
3. Run `/architect` per child feature 66–72 in order: 66 → 67 → 68 → 69 → 71 → 70 → 72 (compliance before hard scale cutover).
4. Update [0001](../0001-stack-and-architecture/index.md) with a “Global stage” addendum pointing here (no silent rewrite of shipped MVP).
5. Only then `/develop` children.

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
