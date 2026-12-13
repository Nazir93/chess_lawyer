# 0072 rationale · Admin desk for pilot evenings

## Context

> ⚠️ Premise note: Building six more Assumed micro specs would keep the architecture debt the engineer asked to clear. The right framing is one ratifying GA enhancement over the live admin desk, not a redesign of Nest modules or a new admin BFF.

During daily ops work, `/develop` recorded Assumed specs 0066 through 0071 so the pilot desk could ship before deliberation. Those files flagged owed decisions: how rich attendance contacts may be under 152-FZ and relative to spec 0017; whether waitlist promote is manual; whether member detail is a new DTO plus notes or dues tables; whether invite deep links can be re issued; where BR labels live; how far tournaments and broadcasts go; how erasure and audit list pollution behave.

The code is largely already on staging. Leaving Assumed forever would block a clean `/architect` → `/develop` → `/check` loop for feature 73. Not deciding would either freeze useful Telegram on the desk or silently widen phone PII.

Forces: production modular NestJS + React admin already in AGENTS.md; Tracer Bullet delivery; RU ПДн minimization; invite codes hashed after create (0008); catalog visibility policy; GA workflow tier for the pilot desk feature.

## Options considered

### Option 1: Ratify one composed desk on the live stack (fix in place)

Deliberate the owed decisions, write one GA spec that supersedes 0066–0071, and close remaining UI gaps against that contract. Reuse membership, catalog, events, invites, settings, rating, notifications, and files APIs.

**Pros**:

- Matches what already works on staging
- Clears Assumed debt without a rewrite
- Keeps module boundaries and 152-FZ posture explicit

**Cons**:

- Leaves some forensic UUID filters and Deferred tournament or segment work for later
- Invite re copy stays browser session scoped

### Option 2: New admin BFF DTO layer (dossier, desk contacts, re issue invites)

Add dedicated admin aggregate endpoints and optional secret store or re issue API, plus notes or dues tables.

**Pros**:

- Cleaner single payload for dossier and desk
- Could re show invite links after create

**Cons**:

- Large schema and authz surface for a pilot evening
- Duplicates catalog and membership rules
- Re issue weakens the 0008 one time plaintext model

### Option 3: Strict 0017 desk only (names and LCC only) plus strip Assumed UI

Remove Telegram from check in, keep dossiers minimal, treat polished UI as out of scope until after the act.

**Pros**:

- Narrowest PII story
- Closest to the letter of early 0017 AC-2

**Cons**:

- Throws away useful staging UX the club already exercises
- Still needs a written decision to supersede Assumed files

## Rationale

Option 1 wins because the desk is already an enhancement of a live system, not a green field. Strangler style fix in place matches ENHANCEMENT practice: keep contracts, thicken the UI, write down the decisions that Assumed only sketched.

Telegram on the desk is allowed only through the existing catalog gate (same visibility member facing surfaces already use). Phone stays off so the desk does not become a new PII channel beyond what Q11 and application flows already constrain. Waitlist promote stays automatic so capacity and offer races remain in the 0016 domain instead of a new admin write. Dossier composition avoids notes or dues schema until product and compliance ask for it. Invite plaintext once (with optional same tab `sessionStorage`) preserves 0008. Typed BR forms and MemberPicker remove everyday UUID paste without pretending the audit journal is a CRM. Rating leaderboard and broadcast self test close daily ops without Swiss or segment engines. Hash routes and quiet audit GET fix operability and log noise.

Option 2 was the runner up for dossier and invite ergonomics; it costs too much schema and authz for the pilot. Option 3 was rejected because it would regress a desk the pilot already depends on without reducing Assumed debt cleanly.

## Cross check closures (2026-12-13)

An independent model flagged missing sources (catalog auth and telegram mask, id kinds, invite link builder, sessionStorage shape, lead invite route, CSV columns and audit, broadcast server force, RBAC pointer, BR schema home, duplicate field set). Those are now named in the build spec Value sourcing and AC text. Deferred: server side member search, audited attendance export, session scoped AUDIT_READ, embedding Telegram on participant DTOs.

## References

**Project sources**:

- Scope feature 73 in `docs/scope/pilot.md`
- Assumed 0066–0071 (superseded by this decision)
- Specs 0008 invites, 0013 venues/files, 0016 waitlist, 0017 check in, 0021 catalog, 0026 rating, 0029 announcements, 0030 audit/settings
- Root `AGENTS.md` (Tracer Bullet, module boundaries, 152-FZ, admin client rules)
- TZ 3.2 rights matrix (`docs/product/tz.md`)
- `apps/server` catalog-visibility, BroadcastService.sendTest, invite link builder
