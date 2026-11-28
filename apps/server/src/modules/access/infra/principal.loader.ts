import { Inject, Injectable } from "@nestjs/common";
import { desc, eq } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { roles } from "../../../db/schema/access.js";
import { applications } from "../../../db/schema/applications.js";
import { users } from "../../../db/schema/auth.js";
import { memberships } from "../../../db/schema/membership.js";
import { profiles } from "../../../db/schema/profiles.js";
import {
  resolvePrincipal,
  type EffectivePrincipal,
  type RoleGrant,
  type UserFacts,
} from "../domain/principal.js";

const DEFAULT_REAPPLY_COOLDOWN_DAYS = 90;

@Injectable()
export class PrincipalLoader {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async loadByUserId(userId: string): Promise<EffectivePrincipal> {
    const facts = await this.loadFacts(userId);
    return resolvePrincipal(facts, {
      reapplyCooldownDays: DEFAULT_REAPPLY_COOLDOWN_DAYS,
    });
  }

  private async loadFacts(userId: string): Promise<UserFacts | null> {
    const userRows = await this.db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const user = userRows[0];
    if (!user) return null;

    const [membershipRows, applicationRows, roleRows, profileRows] = await Promise.all([
      this.db.select().from(memberships).where(eq(memberships.userId, userId)).limit(1),
      this.db
        .select()
        .from(applications)
        .where(eq(applications.userId, userId))
        .orderBy(desc(applications.updatedAt), desc(applications.id))
        .limit(1),
      this.db.select().from(roles).where(eq(roles.userId, userId)),
      this.db
        .select({ displayName: profiles.displayName })
        .from(profiles)
        .where(eq(profiles.userId, userId))
        .limit(1),
    ]);

    const membership = membershipRows[0];
    const application = applicationRows[0];
    const grants: RoleGrant[] = roleRows.map((r) => ({
      role: r.role,
      scopeType: r.scopeType,
      scopeId: r.scopeId,
    }));

    return {
      userId: user.id,
      status: user.status,
      erasedAt: user.erasedAt,
      membership: membership
        ? {
            status: membership.status,
            number: membership.number,
            honorary: membership.honorary,
          }
        : null,
      application: application
        ? {
            status: application.status,
            decidedAt: application.decidedAt,
          }
        : null,
      displayName: profileRows[0]?.displayName ?? null,
      roles: grants,
    };
  }
}
