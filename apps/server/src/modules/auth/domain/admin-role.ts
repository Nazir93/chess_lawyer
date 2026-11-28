import type { EffectivePrincipal } from "../../access/index.js";

/** Global admin or superadmin (spec 0007 AC-1). */
export function principalIsAdmin(principal: EffectivePrincipal): boolean {
  return principal.roles.some(
    (r) => r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin"),
  );
}

/** Admin host login: admin/superadmin or any event organizer (spec 0028 AC-4). */
export function principalCanAccessAdminClient(principal: EffectivePrincipal): boolean {
  if (principalIsAdmin(principal)) return true;
  return principal.roles.some(
    (r) => r.role === "organizer" && r.scopeType === "event" && Boolean(r.scopeId),
  );
}
