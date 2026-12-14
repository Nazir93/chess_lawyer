# Rationale: 0065 global open club architecture

## Context

The MVP was a closed Moscow lawyers’ club: invite only, Telegram identity, Russian UI, data in Russia, about 1 000 members. The customer now wants the **same club** open to people worldwide, about **1M** members, **regional personal data**, **Russian and English**, and **Telegram plus email** sign in.

Without a written target architecture, later features would invent tenancy, scatter PII across regions, or bolt email on in a way that forks accounts.

## Options considered

### Option 1: Multi club platform now

Build organizations, per club billing, and shared infra.

**Pros**: future franchise ready.  
**Cons**: large rewrite; customer asked for one club; delays pilot value.

### Option 2: One club, single global database

Keep one Postgres in one region for everyone.

**Pros**: simple ops.  
**Cons**: fails 152 FZ and GDPR residency expectations the customer chose.

### Option 3: One club, three residency planes (chosen)

Single product and admin; PII partitioned by `ru` / `eu` / `global`.

**Pros**: matches law goals; keeps domain model (member, event, rating) intact.  
**Cons**: more infra and routing work.

## Rationale

Option 3 matches the customer answers on 2026-12-12 and preserves the Tracer Bullet modular monolith. Scale to 1M is capacity and ops work (feature 70), not a new product category. Email auth (66) removes Telegram as a single point of failure for a worldwide audience.

### Ratification 2026-12-14

- **Q34:** open site application with moderation (wider funnel, club keeps control; invites remain).
- **Q35 Assumed:** UK residents in plane `eu` until counsel says otherwise.
- **Q36 Assumed:** rough DAU 3–5% and registration spike 2–5k RPS for feature 70 planning only.
- **Q37:** lawyers / legal only, to keep the LCC brand.
- Global design proceeds without waiting for pilot act (feature 34).

## References

- Customer answers in chat 2026-12-12
- Scope epic [global.md](../../scope/global.md)
- Stack baseline [0001](../0001-stack-and-architecture/index.md)
- Privacy baseline [0004](../0004-access-rbac-privacy/index.md)
