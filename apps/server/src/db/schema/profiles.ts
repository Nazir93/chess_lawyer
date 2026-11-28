import {
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { consentDocumentEnum } from "./enums.js";
import { users } from "./auth.js";

export const profiles = pgTable("profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  avatarFileId: uuid("avatar_file_id"),
  about: text("about"),
  profession: text("profession"),
  specialization: text("specialization"),
  externalRating: text("external_rating"),
  externalRatingUrl: text("external_rating_url"),
  /** Includes telegram (contact_visible), show_in_catalog, about, profession. */
  visibilityFlags: jsonb("visibility_flags").notNull().default({}),
  language: text("language").notNull().default("ru"),
  notificationPrefs: jsonb("notification_prefs").notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const consents = pgTable(
  "consents",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    document: consentDocumentEnum("document").notNull(),
    version: text("version").notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("consents_user_document_version_uidx").on(
      t.userId,
      t.document,
      t.version,
    ),
  ],
);

export const erasureRequestStatusEnumValues = [
  "requested",
  "in_progress",
  "done",
  "rejected",
] as const;

/** BR14 / Q16 queue (stub in feature 5; hard-delete in feature 26). */
export const erasureRequests = pgTable("erasure_requests", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("requested"),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
  dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
  actorAdminId: uuid("actor_admin_id").references(() => users.id, {
    onDelete: "set null",
  }),
  rejectReason: text("reject_reason"),
});
