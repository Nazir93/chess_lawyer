# Rationale: 0021 members catalog

## Context

S14 has no design reference. Q03 decided visibility defaults and catalog opt out. Feature 17 already stores flags. Catalog must enforce them on the server.

## Options considered

### Option 1: New `catalog` Nest module

Clean boundary, but only reads profiles + memberships; adds module without write ownership.

### Option 2: CatalogService inside `profiles` (chosen)

Matches dep map (`profiles` may join-read memberships like events do). Avoids MembershipModule cycle.

## Rationale

Option 2 ships S14 on existing tables and keeps field masking next to visibility domain.

## References

- Q03 in `docs/product/open-questions.md`
- Spec 0020 my profile (flags)
- TZ 3.2 matrix: profiles.readCatalog / readPublic
