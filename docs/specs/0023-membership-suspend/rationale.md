# Rationale: 0023 membership suspend

## Context

UC05 and BR05 require immediate lockout and session revoke. Principal already maps suspended/terminated to restricted_visitor. Admin A04 list/detail exist without mutate actions.

## Options considered

### Option 1: Synchronous fan-out in MembershipService to events + notifications

Creates module cycles (membership↛events).

### Option 2: Outbox for notify/cancel + sync session revoke (chosen)

Matches application approve pattern; sessions revoked in-request so BR05 holds before response returns.

## Rationale

Option 2 keeps boundaries and meets the "next request denied" AC.
