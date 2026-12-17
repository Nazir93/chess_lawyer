import { pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { consentDocumentEnum } from "./enums.js";
import { users } from "./auth.js";
import { files } from "./files.js";

export const announcements = pgTable("announcements", {
  id: uuid("id").primaryKey(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  imageFileId: uuid("image_file_id").references(() => files.id, {
    onDelete: "set null",
  }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  unpublishedAt: timestamp("unpublished_at", { withTimezone: true }),
  authorId: uuid("author_id").references(() => users.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Published privacy / consent document versions (spec 0004). */
export const privacyDocuments = pgTable(
  "privacy_documents",
  {
    id: uuid("id").primaryKey(),
    document: consentDocumentEnum("document").notNull(),
    version: text("version").notNull(),
    bodyMd: text("body_md").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("privacy_documents_document_version_uidx").on(t.document, t.version),
  ],
);
