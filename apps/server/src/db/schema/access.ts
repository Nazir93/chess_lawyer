import { pgTable, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { roleNameEnum, roleScopeTypeEnum } from "./enums.js";
import { users } from "./auth.js";

export const roles = pgTable(
  "roles",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: roleNameEnum("role").notNull(),
    scopeType: roleScopeTypeEnum("scope_type").notNull(),
    scopeId: uuid("scope_id"),
    grantedBy: uuid("granted_by").references(() => users.id, {
      onDelete: "set null",
    }),
    grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Emulates UNIQUE NULLS NOT DISTINCT for global vs scoped roles.
    uniqueIndex("roles_global_uidx")
      .on(t.userId, t.role, t.scopeType)
      .where(sql`${t.scopeId} is null`),
    uniqueIndex("roles_scoped_uidx")
      .on(t.userId, t.role, t.scopeType, t.scopeId)
      .where(sql`${t.scopeId} is not null`),
  ],
);
