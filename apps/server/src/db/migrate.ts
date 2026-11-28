import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { businessRules } from "./schema/settings.js";
import { businessRuleInsertRows } from "./seed/business-rules.js";
import { seedPrivacyDocuments } from "./seed/privacy-documents.js";

/** Fixed constant shared with infra/scripts/migrate.sh (spec 0031). */
/** Must stay within JS safe integer range for node-pg. */
const MIGRATE_LOCK_KEY = 703_100_310_031;
const LOCK_TIMEOUT_MS = 300_000;

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is required");
  }

  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  try {
    await client.query(`SET lock_timeout = '${LOCK_TIMEOUT_MS}'`);
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATE_LOCK_KEY]);
    console.log(`acquired advisory lock ${MIGRATE_LOCK_KEY}`);

    const db = drizzle(client);
    const migrationsFolder = join(
      dirname(fileURLToPath(import.meta.url)),
      "../../drizzle",
    );

    await migrate(db, { migrationsFolder });

    const rows = businessRuleInsertRows();
    for (const row of rows) {
      await db
        .insert(businessRules)
        .values(row)
        .onConflictDoNothing({ target: businessRules.code });
    }

    const operator =
      process.env.PRIVACY_OPERATOR_PLACEHOLDER ?? "Физическое лицо (ФИО уточняется)";
    const privacyInserted = await seedPrivacyDocuments(db, operator);

    console.log(
      `migrated and seeded ${rows.length} business_rules, ${privacyInserted} privacy_documents`,
    );
  } finally {
    try {
      await client.query("SELECT pg_advisory_unlock($1)", [MIGRATE_LOCK_KEY]);
    } catch {
      // ignore unlock errors on failed connect
    }
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
