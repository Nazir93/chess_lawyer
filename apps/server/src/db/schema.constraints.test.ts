import { describe, expect, it } from "vitest";
import { getTableConfig } from "drizzle-orm/pg-core";
import { applications } from "./schema/applications.js";
import { events, registrations, seatOffers } from "./schema/events.js";
import { invites } from "./schema/invites.js";
import { memberships } from "./schema/membership.js";
import { roles } from "./schema/access.js";
import { gamesResults } from "./schema/tournaments.js";
import { memberRatings, ratingLedger } from "./schema/rating.js";
import { users } from "./schema/auth.js";

describe("schema ownership and constraints (static)", () => {
  it("keeps rating cache off memberships", () => {
    const cols = getTableConfig(memberships).columns.map((c) => c.name);
    expect(cols).not.toContain("lcc_rating");
    expect(cols).not.toContain("rated_games_count");
    expect(getTableConfig(memberRatings).name).toBe("member_ratings");
  });

  it("marks rating_ledger and games_results as versioned/append structures", () => {
    const ledger = getTableConfig(ratingLedger).columns.map((c) => c.name);
    expect(ledger).toContain("calculation_run_id");
    const games = getTableConfig(gamesResults).columns.map((c) => c.name);
    expect(games).toContain("lineage_id");
    expect(games).toContain("is_current");
  });

  it("tracks users.erased_at for anonymized display", () => {
    const cols = getTableConfig(users).columns.map((c) => c.name);
    expect(cols).toContain("erased_at");
  });

  it("defines capacity counter on events", () => {
    const cols = getTableConfig(events).columns.map((c) => c.name);
    expect(cols).toContain("registered_count");
    expect(cols).toContain("capacity");
  });

  it("exposes waitlist and offer tables", () => {
    expect(getTableConfig(registrations).name).toBe("registrations");
    expect(getTableConfig(seatOffers).name).toBe("seat_offers");
    expect(getTableConfig(applications).name).toBe("applications");
    expect(getTableConfig(invites).name).toBe("invites");
    expect(getTableConfig(roles).name).toBe("roles");
  });
});
