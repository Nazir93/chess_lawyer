import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { adminCredentials } from "../../../db/schema/auth.js";

@Injectable()
export class AdminCredentialsStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async findByLogin(login: string) {
    const rows = await this.db
      .select()
      .from(adminCredentials)
      .where(eq(adminCredentials.login, login))
      .limit(1);
    return rows[0] ?? null;
  }

  async upsert(input: {
    userId: string;
    login: string;
    passwordHash: string;
  }): Promise<void> {
    const existing = await this.db
      .select()
      .from(adminCredentials)
      .where(eq(adminCredentials.userId, input.userId))
      .limit(1);

    if (existing[0]) {
      await this.db
        .update(adminCredentials)
        .set({
          login: input.login,
          passwordHash: input.passwordHash,
          updatedAt: new Date(),
        })
        .where(eq(adminCredentials.userId, input.userId));
      return;
    }

    await this.db.insert(adminCredentials).values({
      userId: input.userId,
      login: input.login,
      passwordHash: input.passwordHash,
      updatedAt: new Date(),
    });
  }
}
