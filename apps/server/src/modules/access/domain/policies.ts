import type { EffectivePrincipal, RoleGrant } from "./principal.js";

export type PolicyId =
  | "public.welcome"
  | "invites.activate"
  | "applications.writeOwn"
  | "events.readCalendar"
  | "events.register"
  | "membership.readOwnCard"
  | "checkin.verify"
  | "profiles.readCatalog"
  | "profiles.readPublic"
  | "tournaments.submitResults"
  | "tournaments.publish"
  | "applications.review"
  | "invites.issue"
  | "membership.suspend"
  | "admin.assignRoles"
  | "settings.write"
  | "admin.export"
  | "audit.read";

export type ResourceContext = {
  eventId?: string;
  ownerUserId?: string;
  membershipId?: string;
};

function isMember(p: EffectivePrincipal): boolean {
  return p.base === "member";
}

function hasGlobalRole(p: EffectivePrincipal, role: RoleGrant["role"]): boolean {
  return p.roles.some((r) => r.role === role && r.scopeType === "global");
}

function isAdmin(p: EffectivePrincipal): boolean {
  return hasGlobalRole(p, "admin") || hasGlobalRole(p, "superadmin");
}

function isSuperadmin(p: EffectivePrincipal): boolean {
  return hasGlobalRole(p, "superadmin");
}

function isOrganizerOf(p: EffectivePrincipal, eventId: string | undefined): boolean {
  if (!eventId) return false;
  return p.roles.some(
    (r) => r.role === "organizer" && r.scopeType === "event" && r.scopeId === eventId,
  );
}

function owns(p: EffectivePrincipal, ownerUserId: string | undefined): boolean {
  return ownerUserId !== undefined && p.userId !== null && p.userId === ownerUserId;
}

/**
 * Pure matrix evaluation for TZ 3.2 (spec 0004).
 * Empty cells mean that role column does not grant the action.
 * Member base still grants member-column actions even when the user also
 * holds organizer/admin roles (union of grants, not exclusive personas).
 */
export function evaluatePolicy(
  principal: EffectivePrincipal,
  policyId: PolicyId,
  resource: ResourceContext = {},
): boolean {
  switch (policyId) {
    case "public.welcome":
      return true;

    case "invites.activate":
      return principal.base === "visitor";

    case "applications.writeOwn":
      return principal.base === "candidate" && owns(principal, resource.ownerUserId);

    case "events.readCalendar":
      return isMember(principal) || isAdmin(principal);

    case "events.register":
      return isMember(principal);

    case "membership.readOwnCard":
      return isMember(principal) && owns(principal, resource.ownerUserId);

    case "checkin.verify":
      return isOrganizerOf(principal, resource.eventId) || isAdmin(principal);

    case "profiles.readCatalog":
      return isMember(principal) || isAdmin(principal);

    case "profiles.readPublic":
      return isMember(principal) || isAdmin(principal);

    case "tournaments.submitResults":
      return isOrganizerOf(principal, resource.eventId) || isAdmin(principal);

    case "tournaments.publish":
      return isAdmin(principal);

    case "applications.review":
    case "invites.issue":
    case "membership.suspend":
      return isAdmin(principal);

    case "admin.assignRoles":
    case "settings.write":
    case "admin.export":
    case "audit.read":
      return isSuperadmin(principal);

    default: {
      const _exhaustive: never = policyId;
      return _exhaustive;
    }
  }
}
