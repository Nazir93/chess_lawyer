import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { privacyDocuments } from "../schema/content.js";
import { newId } from "../uuid.js";

const DOCS = ["privacy_policy", "membership_consent", "lead_consent"] as const;

/** Idempotent seed of version 1 docs with operator placeholder. */
export async function seedPrivacyDocuments(
  db: NodePgDatabase<Record<string, never>>,
  operatorPlaceholder: string,
): Promise<number> {
  let inserted = 0;
  for (const document of DOCS) {
    const existing = await db
      .select()
      .from(privacyDocuments)
      .where(
        and(eq(privacyDocuments.document, document), eq(privacyDocuments.version, "1")),
      )
      .limit(1);
    if (existing[0]) continue;
    await db.insert(privacyDocuments).values({
      id: newId(),
      document,
      version: "1",
      bodyMd: `# ${document}\n\nОператор: ${operatorPlaceholder}\n\nЧерновой текст до акта; публичная индексация сайта ждёт Q33.`,
    });
    inserted += 1;
  }
  return inserted;
}
