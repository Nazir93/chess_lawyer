import { Inject, Injectable } from "@nestjs/common";
import { and, eq, isNull } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { privacyDocuments } from "../../../db/schema/content.js";
import { consents } from "../../../db/schema/profiles.js";

const REQUIRED_DOCS = ["privacy_policy", "membership_consent"] as const;

export type ConsentDocument = (typeof REQUIRED_DOCS)[number];

@Injectable()
export class ConsentsService {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  /** Current published version per required document (numeric localeCompare). */
  async getCurrentVersions(): Promise<Record<ConsentDocument, string>> {
    const rows = await this.db.select().from(privacyDocuments);
    const current = {
      privacy_policy: "",
      membership_consent: "",
    } satisfies Record<ConsentDocument, string>;

    for (const doc of REQUIRED_DOCS) {
      const versions = rows
        .filter((r) => r.document === doc)
        .map((r) => r.version)
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
      current[doc] = versions[0] ?? "";
    }
    return current;
  }

  /**
   * True when user has non-revoked consents matching current published versions.
   */
  async hasCurrentConsents(userId: string): Promise<boolean> {
    const current = await this.getCurrentVersions();
    if (!current.privacy_policy || !current.membership_consent) return false;

    const rows = await this.db
      .select()
      .from(consents)
      .where(and(eq(consents.userId, userId), isNull(consents.revokedAt)));

    for (const doc of REQUIRED_DOCS) {
      const ok = rows.some((r) => r.document === doc && r.version === current[doc]);
      if (!ok) return false;
    }
    return true;
  }
}
