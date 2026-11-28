import { Injectable } from "@nestjs/common";
import { Policy } from "@nestjs/authorization";
import type { AuthUser } from "../domain/auth-user.js";

/**
 * Admin host routes require an admin-client session (spec 0004 AC-3 / 0007 AC-4)
 * plus a live global admin or superadmin role.
 * App cookies (miniapp/pwa) never authorize /v1/admin/*.
 * Session endpoint also admits organizers (spec 0028); mutating admin APIs stay adminSurface.
 */
@Injectable()
@Policy()
export class AdminClientPolicy {
  adminSurface(user: AuthUser | null) {
    if (!user || user.client !== "admin") return false;
    return user.principal.roles.some(
      (r) =>
        r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin"),
    );
  }

  /** GET /v1/admin/session for admin or organizer clients. */
  adminSession(user: AuthUser | null) {
    if (!user || user.client !== "admin") return false;
    return user.principal.roles.some(
      (r) =>
        (r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin")) ||
        (r.role === "organizer" && r.scopeType === "event" && Boolean(r.scopeId)),
    );
  }
}
