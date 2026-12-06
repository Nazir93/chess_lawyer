import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { memberships } from "./membership.js";
import { tournaments } from "./tournaments.js";

export const memberRatings = pgTable("member_ratings", {
  memberId: uuid("member_id")
    .primaryKey()
    .references(() => memberships.id, { onDelete: "cascade" }),
  lccRating: integer("lcc_rating").notNull().default(1200),
  ratedGamesCount: integer("rated_games_count").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const ratingLedger = pgTable(
  "rating_ledger",
  {
    id: uuid("id").primaryKey(),
    memberId: uuid("member_id").references(() => memberships.id, {
      onDelete: "set null",
    }),
    tournamentId: uuid("tournament_id")
      .notNull()
      .references(() => tournaments.id, { onDelete: "restrict" }),
    calculationRunId: uuid("calculation_run_id").notNull(),
    oldRating: integer("old_rating").notNull(),
    delta: integer("delta").notNull(),
    newRating: integer("new_rating").notNull(),
    calculatedAt: timestamp("calculated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    formulaVersion: text("formula_version").notNull(),
  },
  (t) => [
    index("rating_ledger_member_calc_idx").on(t.memberId, t.calculatedAt),
    index("rating_ledger_run_idx").on(t.calculationRunId),
  ],
);
