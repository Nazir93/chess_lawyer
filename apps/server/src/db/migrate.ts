import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { businessRules } from "./schema/settings.js";
import { businessRuleInsertRows } from "./seed/business-rules.js";
import { seedPrivacyDocuments } from "./seed/privacy-documents.js";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is required");
  }

  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool);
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
    process.env.PRIVACY_OPERATOR_PLACEHOLDER ?? "Оператор ПДн (уточняется)";
  const privacyInserted = await seedPrivacyDocuments(db, operator);

  await pool.end();
  console.log(
    `migrated and seeded ${rows.length} business_rules, ${privacyInserted} privacy_documents`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
