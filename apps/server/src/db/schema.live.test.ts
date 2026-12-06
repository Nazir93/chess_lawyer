import { describe, expect, it } from "vitest";
import { Pool } from "pg";

const url = process.env.DATABASE_URL;

describe.runIf(Boolean(url))("live schema", () => {
  it("has core tables and seeded business rules", async () => {
    const pool = new Pool({ connectionString: url });
    try {
      const tables = await pool.query<{ tablename: string }>(
        `select tablename from pg_tables where schemaname = 'public' order by tablename`,
      );
      const names = tables.rows.map((row) => row.tablename);
      expect(names).toEqual(
        expect.arrayContaining([
          "users",
          "memberships",
          "member_ratings",
          "events",
          "registrations",
          "games_results",
          "rating_ledger",
          "business_rules",
          "outbox_messages",
        ]),
      );

      const rules = await pool.query<{ count: string }>(
        `select count(*)::text as count from business_rules`,
      );
      expect(rules.rows[0]?.count).toBe("16");
    } finally {
      await pool.end();
    }
  });
});
