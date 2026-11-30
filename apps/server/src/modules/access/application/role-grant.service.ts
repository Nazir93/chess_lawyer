import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { roles } from "../../../db/schema/access.js";
import { users } from "../../../db/schema/auth.js";
import { newId } from "../../../db/uuid.js";

type GlobalAdminRole = "admin" | "superadmin";

export type GlobalRoleRecord = {
  id: string;
  userId: string;
  role: GlobalAdminRole;
  grantedAt: Date;
  grantedBy: string | null;
};

type Tx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

@Injectable()
export class RoleGrantService {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async assignEventOrganizer(input: {
    userId: string;
    eventId: string;
    grantedBy: string;
  }) {
    const [user] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, input.userId))
      .limit(1);
    if (!user) {
      throw new NotFoundException({
        code: "user_not_found",
        message: "User not found",
      });
    }

    const existing = await this.db
      .select()
      .from(roles)
      .where(
        and(
          eq(roles.userId, input.userId),
          eq(roles.role, "organizer"),
          eq(roles.scopeType, "event"),
          eq(roles.scopeId, input.eventId),
        ),
      )
      .limit(1);
    if (existing[0]) {
      return {
        userId: existing[0].userId,
        roleId: existing[0].id,
        grantedAt: existing[0].grantedAt.toISOString(),
        created: false,
      };
    }

    try {
      const [row] = await this.db
        .insert(roles)
        .values({
          id: newId(),
          userId: input.userId,
          role: "organizer",
          scopeType: "event",
          scopeId: input.eventId,
          grantedBy: input.grantedBy,
        })
        .returning();
      return {
        userId: row!.userId,
        roleId: row!.id,
        grantedAt: row!.grantedAt.toISOString(),
        created: true,
      };
    } catch {
      throw new ConflictException({
        code: "role_assign_conflict",
        message: "Could not assign organizer",
      });
    }
  }

  async listEventOrganizers(eventId: string) {
    const map = await this.listOrganizersForEvents([eventId]);
    return { items: map.get(eventId) ?? [] };
  }

  /** Spec 0043: one query for organizers across many events. */
  async listOrganizersForEvents(eventIds: string[]) {
    const map = new Map<
      string,
      Array<{ userId: string; roleId: string; grantedAt: string }>
    >();
    for (const id of eventIds) map.set(id, []);
    if (eventIds.length === 0) return map;
    const rows = await this.db
      .select()
      .from(roles)
      .where(
        and(
          eq(roles.role, "organizer"),
          eq(roles.scopeType, "event"),
          inArray(roles.scopeId, eventIds),
        ),
      );
    for (const r of rows) {
      if (!r.scopeId) continue;
      const list = map.get(r.scopeId) ?? [];
      list.push({
        userId: r.userId,
        roleId: r.id,
        grantedAt: r.grantedAt.toISOString(),
      });
      map.set(r.scopeId, list);
    }
    return map;
  }

  async listOrganizerEventIds(userId: string): Promise<string[]> {
    const rows = await this.db
      .select({ scopeId: roles.scopeId })
      .from(roles)
      .where(
        and(
          eq(roles.userId, userId),
          eq(roles.role, "organizer"),
          eq(roles.scopeType, "event"),
        ),
      );
    return rows
      .map((r) => r.scopeId)
      .filter((id): id is string => typeof id === "string" && id.length > 0);
  }

  async listGlobalAdmins(): Promise<GlobalRoleRecord[]> {
    const rows = await this.db
      .select()
      .from(roles)
      .where(
        and(
          isNull(roles.scopeId),
          eq(roles.scopeType, "global"),
          sql`${roles.role} in ('admin', 'superadmin')`,
        ),
      );
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      role: r.role as GlobalAdminRole,
      grantedAt: r.grantedAt,
      grantedBy: r.grantedBy,
    }));
  }

  async findGlobalAdminById(roleId: string): Promise<GlobalRoleRecord | null> {
    const [row] = await this.db
      .select()
      .from(roles)
      .where(eq(roles.id, roleId))
      .limit(1);
    if (
      !row ||
      row.scopeType !== "global" ||
      row.scopeId != null ||
      (row.role !== "admin" && row.role !== "superadmin")
    ) {
      return null;
    }
    return {
      id: row.id,
      userId: row.userId,
      role: row.role as GlobalAdminRole,
      grantedAt: row.grantedAt,
      grantedBy: row.grantedBy,
    };
  }

  async insertGlobalAdmin(input: {
    userId: string;
    role: GlobalAdminRole;
    grantedBy: string;
  }): Promise<{ record: GlobalRoleRecord; created: boolean }> {
    return this.db.transaction((tx) => this.insertGlobalAdminInTx(input, tx));
  }

  /** Inserts a global admin/superadmin grant inside an open txn (for same-txn audit). */
  async insertGlobalAdminInTx(
    input: {
      userId: string;
      role: GlobalAdminRole;
      grantedBy: string;
    },
    tx: Tx,
  ): Promise<{ record: GlobalRoleRecord; created: boolean }> {
    const [user] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, input.userId))
      .limit(1);
    if (!user) {
      throw new NotFoundException({
        code: "user_not_found",
        message: "User not found",
      });
    }

    const [existing] = await tx
      .select()
      .from(roles)
      .where(
        and(
          eq(roles.userId, input.userId),
          eq(roles.role, input.role),
          eq(roles.scopeType, "global"),
          isNull(roles.scopeId),
        ),
      )
      .limit(1);
    if (existing) {
      return {
        created: false,
        record: {
          id: existing.id,
          userId: existing.userId,
          role: existing.role as GlobalAdminRole,
          grantedAt: existing.grantedAt,
          grantedBy: existing.grantedBy,
        },
      };
    }

    try {
      const [inserted] = await tx
        .insert(roles)
        .values({
          id: newId(),
          userId: input.userId,
          role: input.role,
          scopeType: "global",
          scopeId: null,
          grantedBy: input.grantedBy,
        })
        .returning();
      return {
        created: true,
        record: {
          id: inserted!.id,
          userId: inserted!.userId,
          role: inserted!.role as GlobalAdminRole,
          grantedAt: inserted!.grantedAt,
          grantedBy: inserted!.grantedBy,
        },
      };
    } catch {
      // Concurrent insert hit roles_global_uidx → treat as idempotent.
      const [race] = await tx
        .select()
        .from(roles)
        .where(
          and(
            eq(roles.userId, input.userId),
            eq(roles.role, input.role),
            eq(roles.scopeType, "global"),
            isNull(roles.scopeId),
          ),
        )
        .limit(1);
      if (!race) {
        throw new ConflictException({
          code: "role_conflict",
          message: "Could not create or load global admin role",
        });
      }
      return {
        created: false,
        record: {
          id: race.id,
          userId: race.userId,
          role: race.role as GlobalAdminRole,
          grantedAt: race.grantedAt,
          grantedBy: race.grantedBy,
        },
      };
    }
  }

  async deleteGlobalAdminInTx(roleId: string, tx: Tx): Promise<GlobalRoleRecord> {
    await tx.execute(
      sql`select id from roles where scope_type = 'global' and role = 'superadmin' and scope_id is null for update`,
    );

    const [row] = await tx.select().from(roles).where(eq(roles.id, roleId)).limit(1);
    if (
      !row ||
      row.scopeType !== "global" ||
      row.scopeId != null ||
      (row.role !== "admin" && row.role !== "superadmin")
    ) {
      throw new NotFoundException({
        code: "role_not_found",
        message: "Global admin role not found",
      });
    }

    if (row.role === "superadmin") {
      const countRows = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(roles)
        .where(
          and(
            eq(roles.role, "superadmin"),
            eq(roles.scopeType, "global"),
            isNull(roles.scopeId),
          ),
        );
      if ((countRows[0]?.n ?? 0) <= 1) {
        throw new ConflictException({
          code: "last_superadmin",
          message: "Cannot revoke the last superadmin",
        });
      }
    }

    await tx.delete(roles).where(eq(roles.id, roleId));
    return {
      id: row.id,
      userId: row.userId,
      role: row.role as GlobalAdminRole,
      grantedAt: row.grantedAt,
      grantedBy: row.grantedBy,
    };
  }

  async userHasGlobalAdminRole(userId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: roles.id })
      .from(roles)
      .where(
        and(
          eq(roles.userId, userId),
          eq(roles.scopeType, "global"),
          isNull(roles.scopeId),
          sql`${roles.role} in ('admin', 'superadmin')`,
        ),
      )
      .limit(1);
    return Boolean(rows[0]);
  }

  async revokeAllOrganizerGrants(userId: string, tx: Tx): Promise<void> {
    await tx
      .delete(roles)
      .where(
        and(
          eq(roles.userId, userId),
          eq(roles.role, "organizer"),
          eq(roles.scopeType, "event"),
        ),
      );
  }
}
