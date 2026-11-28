import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { adminMfa } from "../../../db/schema/auth.js";
import { newId } from "../../../db/uuid.js";

export type AdminMfaRow = {
  id: string;
  userId: string;
  totpSecretEncrypted: string;
  backupCodesHash: string;
  enabledAt: Date;
};

@Injectable()
export class AdminMfaStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async findByUserId(userId: string): Promise<AdminMfaRow | null> {
    const rows = await this.db
      .select()
      .from(adminMfa)
      .where(eq(adminMfa.userId, userId))
      .limit(1);
    return rows[0] ?? null;
  }

  async insert(input: {
    userId: string;
    totpSecretEncrypted: string;
    backupCodesHash: string;
  }): Promise<AdminMfaRow> {
    const id = newId();
    const enabledAt = new Date();
    await this.db.insert(adminMfa).values({
      id,
      userId: input.userId,
      totpSecretEncrypted: input.totpSecretEncrypted,
      backupCodesHash: input.backupCodesHash,
      enabledAt,
    });
    return {
      id,
      userId: input.userId,
      totpSecretEncrypted: input.totpSecretEncrypted,
      backupCodesHash: input.backupCodesHash,
      enabledAt,
    };
  }

  async updateBackupHashes(userId: string, backupCodesHash: string): Promise<void> {
    await this.db
      .update(adminMfa)
      .set({ backupCodesHash })
      .where(eq(adminMfa.userId, userId));
  }
}
