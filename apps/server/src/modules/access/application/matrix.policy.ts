import { Injectable } from "@nestjs/common";
import { Policy } from "@nestjs/authorization";
import type { AuthUser } from "../domain/auth-user.js";
import {
  evaluatePolicy,
  type PolicyId,
  type ResourceContext,
} from "../domain/policies.js";
import { resolvePrincipal, type EffectivePrincipal } from "../domain/principal.js";

function toPrincipal(user: AuthUser | null): EffectivePrincipal {
  if (!user) {
    return resolvePrincipal(null, { reapplyCooldownDays: 90 });
  }
  return user.principal;
}

/**
 * Nest policy wrapping the pure matrix. Abilities match PolicyId names
 * with dots replaced by camel segments for method names where needed.
 */
@Injectable()
@Policy()
export class MatrixPolicy {
  welcome(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "public.welcome");
  }

  invitesActivate(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "invites.activate");
  }

  applicationsWriteOwn(user: AuthUser | null, ownerUserId: string) {
    return evaluatePolicy(toPrincipal(user), "applications.writeOwn", {
      ownerUserId,
    });
  }

  /** Spec 0009: create draft only as visitor (not restricted / candidate). */
  canOpenApplication(user: AuthUser | null) {
    return toPrincipal(user).base === "visitor";
  }

  eventsReadCalendar(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "events.readCalendar");
  }

  eventsRegister(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "events.register");
  }

  eventsManage(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "events.manage");
  }

  membershipReadOwnCard(user: AuthUser | null, ownerUserId: string) {
    return evaluatePolicy(toPrincipal(user), "membership.readOwnCard", {
      ownerUserId,
    });
  }

  membershipReadHome(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "membership.readHome");
  }

  checkinVerify(user: AuthUser | null, eventId: string) {
    return evaluatePolicy(toPrincipal(user), "checkin.verify", { eventId });
  }

  profilesReadCatalog(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "profiles.readCatalog");
  }

  profilesReadPublic(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "profiles.readPublic");
  }

  tournamentsSubmitResults(user: AuthUser | null, eventId: string) {
    return evaluatePolicy(toPrincipal(user), "tournaments.submitResults", {
      eventId,
    });
  }

  tournamentsPublish(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "tournaments.publish");
  }

  applicationsReview(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "applications.review");
  }

  invitesIssue(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "invites.issue");
  }

  leadsManage(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "leads.manage");
  }

  venuesManage(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "venues.manage");
  }

  venuesRead(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "venues.read");
  }

  filesUploadVenue(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "files.uploadVenue");
  }

  filesUploadAvatar(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "files.uploadAvatar");
  }

  profilesWriteOwn(user: AuthUser | null, ownerUserId: string) {
    return evaluatePolicy(toPrincipal(user), "profiles.writeOwn", {
      ownerUserId,
    });
  }

  membersRead(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "members.read");
  }

  membershipSuspend(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "membership.suspend");
  }

  adminAssignRoles(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "admin.assignRoles");
  }

  settingsWrite(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "settings.write");
  }

  adminExport(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "admin.export");
  }

  auditRead(user: AuthUser | null) {
    if (!user || user.client !== "admin") return false;
    return evaluatePolicy(toPrincipal(user), "audit.read");
  }

  erasureFulfill(user: AuthUser | null) {
    if (!user || user.client !== "admin") return false;
    return evaluatePolicy(toPrincipal(user), "erasure.fulfill");
  }

  notificationsReadOwn(user: AuthUser | null) {
    return evaluatePolicy(toPrincipal(user), "notifications.readOwn");
  }

  /** Service-side helper when ability needs a ResourceContext. */
  allow(
    user: AuthUser | null,
    policyId: PolicyId,
    resource: ResourceContext = {},
  ): boolean {
    return evaluatePolicy(toPrincipal(user), policyId, resource);
  }
}
