import type { EffectivePrincipal } from "../../access/index.js";

/** Global admin or superadmin (spec 0007 AC-1). */
export function principalIsAdmin(principal: EffectivePrincipal): boolean {
  return principal.roles.some(
    (r) => r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin"),
  );
}
