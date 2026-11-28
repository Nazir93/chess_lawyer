import { Inject, Injectable } from "@nestjs/common";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { roles } from "../../../db/schema/access.js";
import { users } from "../../../db/schema/auth.js";

@Injectable()
export class UsersLookupStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async findIdByTelegramId(telegramId: number): Promise<string | null> {
    const rows = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.telegramId, telegramId))
      .limit(1);
    return rows[0]?.id ?? null;
  }

  async findTelegramIdByUserId(userId: string): Promise<number | null> {
    const rows = await this.db
      .select({ telegramId: users.telegramId })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const id = rows[0]?.telegramId;
    return id == null ? null : Number(id);
  }

  /** Global admin/superadmin users with a Telegram id (lead alerts). */
  async listAdminTelegramRecipients(): Promise<
    { userId: string; telegramId: number }[]
  > {
    const rows = await this.db
      .select({
        userId: users.id,
        telegramId: users.telegramId,
      })
      .from(roles)
      .innerJoin(users, eq(users.id, roles.userId))
      .where(
        and(
          inArray(roles.role, ["admin", "superadmin"]),
          eq(roles.scopeType, "global"),
          isNotNull(users.telegramId),
        ),
      );
    const seen = new Set<string>();
    const out: { userId: string; telegramId: number }[] = [];
    for (const r of rows) {
      if (r.telegramId == null || seen.has(r.userId)) continue;
      seen.add(r.userId);
      out.push({ userId: r.userId, telegramId: Number(r.telegramId) });
    }
    return out;
  }
}
