import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { eq } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { users } from "../../../db/schema/auth.js";
import { newId } from "../../../db/uuid.js";
import type { AppEnv } from "../../../env.js";

/**
 * Auth-owned user upsert for local/staging demo seed (spec 0032).
 * Refuses outside APP_ENV allow-list (server-side, not caller trust).
 */
@Injectable()
export class DemoUsersService {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  async ensureByTelegramId(input: {
    telegramId: number;
    username?: string | null;
  }): Promise<{ userId: string; created: boolean }> {
    const appEnv = this.config.get("APP_ENV", { infer: true });
    if (appEnv !== "local" && appEnv !== "staging") {
      throw new ForbiddenException({
        code: "demo_seed_forbidden",
        message: "Demo user upsert allowed only on local/staging",
      });
    }

    const existing = await this.db
      .select()
      .from(users)
      .where(eq(users.telegramId, input.telegramId))
      .limit(1);
    if (existing[0]) {
      await this.db
        .update(users)
        .set({
          telegramUsername: input.username ?? existing[0].telegramUsername,
          lastLoginAt: existing[0].lastLoginAt,
        })
        .where(eq(users.id, existing[0].id));
      return { userId: existing[0].id, created: false };
    }
    const id = newId();
    await this.db.insert(users).values({
      id,
      telegramId: input.telegramId,
      telegramUsername: input.username ?? null,
      lastLoginAt: new Date(),
      status: "active",
    });
    return { userId: id, created: true };
  }
}
