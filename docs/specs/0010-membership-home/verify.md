# 0010 Verify: Членство и главная

## API probe

1. Visitor with unused redemption → create → submit (with consents) → admin approve.
2. Expect: application `approved`; `memberships` row; `GET /v1/me` → `base=member`, `membershipNumber` matches `LCC-\d{4,}`.
3. `GET /v1/home` → 200 with empty section stubs; visitor session → 403 `home_forbidden`.
4. Second user approve → distinct number; reject path → no membership.
5. `GET /v1/admin/members` lists the new member; detail by id.

## UI manual (optional)

- S06 greeting shows display name + number; empty blocks readable; bottom nav stubs.
- A04 list/detail on phone width.
- Mini App and PWA same home after approve (refresh me).
