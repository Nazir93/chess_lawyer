# Verify: membership suspend · spec 0023

## Commands

- [x] `vitest` membership status + service → passed → AC-1
- [x] `tsc --noEmit` server → clean
- [x] `pnpm depcruise` → green

## Surfaces

- [x] `POST /v1/admin/members/:id/suspend|terminate|restore` → AC-1, AC-2
- [x] Session revoke + audit + outbox topics → AC-2, AC-3
- [x] MembershipOutboxConsumer notify + cancelUpcoming + chat kick → AC-4
- [x] Admin A04 detail actions → AC-5

## Live optional

- [ ] Suspend active member → next `/v1/home` 401/403; restore works

## AC coverage

AC-1…AC-5 met at unit/surface level.
