import type { EffectivePrincipal, RoleGrant } from "./principal.js";

export type PolicyId =
  | "public.welcome"
  | "invites.activate"
  | "applications.writeOwn"
  | "events.readCalendar"
  | "events.register"
  | "events.manage"
  | "membership.readOwnCard"
  | "membership.readHome"
  | "checkin.verify"
  | "profiles.readCatalog"
  | "profiles.readPublic"
  | "tournaments.submitResults"
  | "tournaments.publish"
  | "applications.review"
  | "invites.issue"
  | "leads.manage"
  | "venues.manage"
  | "venues.read"
  | "files.uploadVenue"
  | "files.uploadAvatar"
  | "profiles.writeOwn"
  | "members.read"
  | "membership.suspend"
  | "admin.assignRoles"
  | "settings.write"
  | "admin.export"
  | "audit.read"
  | "erasure.fulfill"
  | "notifications.readOwn";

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

    case "events.manage":
      return isAdmin(principal);

    case "membership.readOwnCard":
      return isMember(principal) && owns(principal, resource.ownerUserId);

    case "membership.readHome":
      return isMember(principal);

    case "checkin.verify":
      return isOrganizerOf(principal, resource.eventId) || isAdmin(principal);

    case "profiles.readCatalog":
      return isMember(principal) || isAdmin(principal);

    case "profiles.readPublic":
      return isMember(principal) || isAdmin(principal);

    case "profiles.writeOwn":
      return isMember(principal) && owns(principal, resource.ownerUserId);

    case "files.uploadAvatar":
      return isMember(principal);

    case "tournaments.submitResults":
      return isOrganizerOf(principal, resource.eventId) || isAdmin(principal);

    case "tournaments.publish":
      return isAdmin(principal);

    case "applications.review":
    case "invites.issue":
    case "leads.manage":
    case "venues.manage":
    case "files.uploadVenue":
    case "members.read":
    case "membership.suspend":
      return isAdmin(principal);

    case "venues.read":
      return isMember(principal) || isAdmin(principal);

    case "admin.assignRoles":
    case "settings.write":
    case "admin.export":
    case "audit.read":
    case "erasure.fulfill":
      return isSuperadmin(principal);

    case "notifications.readOwn":
      return (
        principal.userId !== null &&
        principal.base !== "anonymous" &&
        principal.base !== "blocked"
      );

    default: {
      const _exhaustive: never = policyId;
      return _exhaustive;
    }
  }
}
