import {
  boolean,
  date,
  pgSequence,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { membershipStatusEnum, membershipTypeEnum } from "./enums.js";
import { users } from "./auth.js";

export const membershipNumberSeq = pgSequence("membership_number_seq", {
  startWith: 1,
  increment: 1,
  minValue: 1,
  cache: 1,
});

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    number: text("number").notNull(),
    type: membershipTypeEnum("type").notNull().default("regular"),
    honorary: boolean("honorary").notNull().default(false),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    status: membershipStatusEnum("status").notNull().default("active"),
    statusChangedAt: timestamp("status_changed_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    adminNote: text("admin_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("memberships_user_uidx").on(t.userId),
    uniqueIndex("memberships_number_uidx").on(t.number),
  ],
);
