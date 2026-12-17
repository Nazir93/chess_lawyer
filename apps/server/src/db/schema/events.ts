import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import {
  eventStatusEnum,
  eventTypeEnum,
  registrationStatusEnum,
  seatOfferStatusEnum,
} from "./enums.js";
import { users } from "./auth.js";
import { files } from "./files.js";
import { memberships } from "./membership.js";
import { venues } from "./venues.js";

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey(),
    type: eventTypeEnum("type").notNull(),
    title: text("title").notNull(),
    venueId: uuid("venue_id").references(() => venues.id, {
      onDelete: "set null",
    }),
    coverFileId: uuid("cover_file_id").references(() => files.id, {
      onDelete: "set null",
    }),
    description: text("description"),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    cutoffAt: timestamp("cutoff_at", { withTimezone: true }).notNull(),
    capacity: integer("capacity"),
    registeredCount: integer("registered_count").notNull().default(0),
    status: eventStatusEnum("status").notNull().default("draft"),
    cancelReason: text("cancel_reason"),
    freePlayAfter: boolean("free_play_after").notNull().default(false),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "events_capacity_bounds",
      sql`${t.capacity} is null or ${t.registeredCount} <= ${t.capacity}`,
    ),
    index("events_status_start_idx").on(t.status, t.startAt),
  ],
);

export const registrations = pgTable(
  "registrations",
  {
    id: uuid("id").primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "restrict" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => memberships.id, { onDelete: "restrict" }),
    status: registrationStatusEnum("status").notNull(),
    waitlistPosition: integer("waitlist_position"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("registrations_event_member_uidx").on(t.eventId, t.memberId),
    uniqueIndex("registrations_event_waitlist_uidx")
      .on(t.eventId, t.waitlistPosition)
      .where(sql`${t.waitlistPosition} is not null`),
    index("registrations_event_status_idx").on(t.eventId, t.status),
    index("registrations_member_created_idx").on(t.memberId, t.createdAt),
  ],
);

export const seatOffers = pgTable(
  "seat_offers",
  {
    id: uuid("id").primaryKey(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    offeredAt: timestamp("offered_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    status: seatOfferStatusEnum("status").notNull().default("pending"),
  },
  (t) => [
    uniqueIndex("seat_offers_one_pending_uidx")
      .on(t.registrationId)
      .where(sql`${t.status} = 'pending'`),
  ],
);
