/** Derive door-checkin event options from session roles (spec 0076). */

export type RoleLike = {
  role: string;
  scopeType: string;
  scopeId?: string | null;
};

export function isGlobalAdmin(roles: readonly RoleLike[]): boolean {
  return roles.some(
    (r) => r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin"),
  );
}

export function organizerEventIds(roles: readonly RoleLike[]): string[] {
  const ids = roles
    .filter((r) => r.role === "organizer" && r.scopeType === "event" && r.scopeId)
    .map((r) => r.scopeId!)
    .filter(Boolean);
  return [...new Set(ids)];
}
