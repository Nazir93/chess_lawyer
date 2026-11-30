import {
  check,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { inviteKindEnum, inviteStatusEnum } from "./enums.js";
import { users } from "./auth.js";

export const invites = pgTable(
  "invites",
  {
    id: uuid("id").primaryKey(),
    codeHash: text("code_hash").notNull(),
    kind: inviteKindEnum("kind").notNull(),
    intendedFor: text("intended_for"),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    maxUses: integer("max_uses").notNull(),
    usedCount: integer("used_count").notNull().default(0),
    status: inviteStatusEnum("status").notNull().default("active"),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("invites_code_hash_uidx").on(t.codeHash),
    check(
      "invites_used_count_bounds",
      sql`${t.usedCount} >= 0 and ${t.usedCount} <= ${t.maxUses}`,
    ),
  ],
);

export const inviteRedemptions = pgTable(
  "invite_redemptions",
  {
    id: uuid("id").primaryKey(),
    inviteId: uuid("invite_id")
      .notNull()
      .references(() => invites.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    redeemedAt: timestamp("redeemed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("invite_redemptions_invite_user_uidx").on(t.inviteId, t.userId)],
);
