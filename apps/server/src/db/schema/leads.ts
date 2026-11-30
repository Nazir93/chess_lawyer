import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { leadContactKindEnum, leadSourceEnum, leadStatusEnum } from "./enums.js";
import { invites } from "./invites.js";

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey(),
    name: text("name").notNull(),
    contactKind: leadContactKindEnum("contact_kind").notNull(),
    contactValue: text("contact_value").notNull(),
    contactHash: text("contact_hash").notNull(),
    practiceArea: text("practice_area"),
    chessLevel: text("chess_level"),
    comment: text("comment"),
    consentVersion: text("consent_version").notNull(),
    source: leadSourceEnum("source").notNull().default("site_form"),
    utm: jsonb("utm").notNull().default({}),
    status: leadStatusEnum("status").notNull().default("new"),
    adminNote: text("admin_note"),
    inviteId: uuid("invite_id").references(() => invites.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    statusChangedAt: timestamp("status_changed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("leads_contact_hash_uidx").on(t.contactHash),
    index("leads_status_changed_idx").on(t.status, t.statusChangedAt),
  ],
);
