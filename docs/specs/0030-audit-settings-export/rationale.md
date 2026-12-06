# Rationale: 0030 Audit, settings, export

## Context

Slice 5 needs A11 and the restricted member export from A04. Writers already append to `audit_logs`; `GET /v1/admin/audit` exists but has no admin UI. Erasure requests are stubs (status patch without anonymization). Settings only expose `getBusinessRule` for other modules. Global admin roles are seeded/bootstrap only; organizers are assignable on events. Q16 and Q20 are decided defaults. Feature 27 owns real backups.

Without this slice the club cannot demonstrate 152-FZ erasure, role governance, or auditable exports from the product UI.

## Options considered

### Option 1: Full A11 in one feature (chosen)

Ship audit UI, global role grants, BR settings read/write, CSV export, and real erasure fulfill together.

**Pros**: Matches scope Done when; closes Q16/Q20 in product; one Tracer Bullet through compliance surfaces.

**Cons**: Wide AC surface; erasure orchestration must avoid `profiles ↔ membership` cycles.

### Option 2: Audit + CSV only

Defer roles and settings UI.

**Pros**: Smaller build.

**Cons**: Leaves Done when incomplete; roles stay bootstrap-only.

### Option 3: New `compliance` Nest module

Centralize export/erasure/settings admin HTTP.

**Pros**: One admin facade.

**Cons**: Against 0001 ownership (audit/settings/membership/profiles already exist); risks god-module.

## Rationale

Option 1 fits Tracer Bullet and existing module map. Reuse stubs; tighten erasure admin to superadmin; use a membership port for terminate-on-erasure; put CSV export in the `admin` facade so `membership` does not import `rating`/`events`. Add `status_changed_at` because Q20 needs a real status change time and the table had none. Keep backups out of scope so feature 27 stays the single ops owner.

Cross check (another model, GA): PASS_WITH_GAPS → recommended fixes applied to `index.md` (column sources, export home, erasure port/txn split, role locks, settings cache, nav gate).

## References

- ТЗ §3.2 matrix (superadmin: roles, settings, export, audit)
- ТЗ A04 / A11 screen list
- Q16, Q20 in `docs/product/open-questions.md`
- Specs 0004, 0007, 0020, 0023, 0028
