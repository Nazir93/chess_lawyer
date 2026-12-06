import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import {
  gameResultEnum,
  tournamentRatingPolicyEnum,
  tournamentStatusEnum,
  tournamentSystemEnum,
} from "./enums.js";
import { users } from "./auth.js";
import { events } from "./events.js";
import { memberships } from "./membership.js";

export const tournaments = pgTable(
  "tournaments",
  {
    id: uuid("id").primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    system: tournamentSystemEnum("system").notNull(),
    timeControl: text("time_control").notNull(),
    rounds: integer("rounds").notNull().default(0),
    tiebreaks: jsonb("tiebreaks").notNull().default([]),
    ratingPolicy: tournamentRatingPolicyEnum("rating_policy").notNull(),
    status: tournamentStatusEnum("status").notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    publishedBy: uuid("published_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("tournaments_event_uidx").on(t.eventId)],
);

export const gamesResults = pgTable(
  "games_results",
  {
    id: uuid("id").primaryKey(),
    tournamentId: uuid("tournament_id")
      .notNull()
      .references(() => tournaments.id, { onDelete: "cascade" }),
    lineageId: uuid("lineage_id").notNull(),
    version: integer("version").notNull().default(1),
    roundNo: integer("round_no"),
    boardNo: integer("board_no"),
    whiteMemberId: uuid("white_member_id").references(() => memberships.id, {
      onDelete: "set null",
    }),
    blackMemberId: uuid("black_member_id").references(() => memberships.id, {
      onDelete: "set null",
    }),
    result: gameResultEnum("result").notNull(),
    isRated: boolean("is_rated").notNull().default(true),
    isCurrent: boolean("is_current").notNull().default(true),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    supersedesId: uuid("supersedes_id"),
  },
  (t) => [
    uniqueIndex("games_results_current_lineage_uidx")
      .on(t.lineageId)
      .where(sql`${t.isCurrent} = true`),
    uniqueIndex("games_results_supersedes_uidx")
      .on(t.supersedesId)
      .where(sql`${t.supersedesId} is not null`),
    index("games_results_tournament_round_idx").on(t.tournamentId, t.roundNo),
  ],
);
