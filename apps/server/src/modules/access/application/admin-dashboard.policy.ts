import { Injectable } from "@nestjs/common";
import { Policy } from "@nestjs/authorization";
import type { AuthUser } from "../domain/auth-user.js";

/**
 * Dashboard (spec 0028): admin client session plus global admin/superadmin
 * or any event-scoped organizer grant. Other /v1/admin/* keep AdminClientPolicy.
 */
@Injectable()
@Policy()
export class AdminDashboardPolicy {
  dashboard(user: AuthUser | null) {
    if (!user || user.client !== "admin") return false;
    return user.principal.roles.some(
      (r) =>
        (r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin")) ||
        (r.role === "organizer" && r.scopeType === "event" && Boolean(r.scopeId)),
    );
  }
}
