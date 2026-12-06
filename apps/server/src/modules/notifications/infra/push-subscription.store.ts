import { Inject, Injectable } from "@nestjs/common";
import { and, eq, isNull } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { pushSubscriptions } from "../../../db/schema/notifications.js";
import { newId } from "../../../db/uuid.js";

export type PushKeys = { p256dh: string; auth: string };

@Injectable()
export class PushSubscriptionStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async upsert(input: { userId: string; endpoint: string; keys: PushKeys }) {
    const existing = await this.db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.endpoint, input.endpoint))
      .limit(1);
    if (existing[0]) {
      const [row] = await this.db
        .update(pushSubscriptions)
        .set({
          userId: input.userId,
          keys: input.keys,
          revokedAt: null,
        })
        .where(eq(pushSubscriptions.id, existing[0].id))
        .returning();
      return row!;
    }
    const [row] = await this.db
      .insert(pushSubscriptions)
      .values({
        id: newId(),
        userId: input.userId,
        endpoint: input.endpoint,
        keys: input.keys,
      })
      .returning();
    return row!;
  }

  async revokeEndpoint(userId: string, endpoint: string): Promise<number> {
    const rows = await this.db
      .update(pushSubscriptions)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(pushSubscriptions.userId, userId),
          eq(pushSubscriptions.endpoint, endpoint),
          isNull(pushSubscriptions.revokedAt),
        ),
      )
      .returning({ id: pushSubscriptions.id });
    return rows.length;
  }

  async revokeAllForUser(userId: string): Promise<number> {
    const rows = await this.db
      .update(pushSubscriptions)
      .set({ revokedAt: new Date() })
      .where(
        and(eq(pushSubscriptions.userId, userId), isNull(pushSubscriptions.revokedAt)),
      )
      .returning({ id: pushSubscriptions.id });
    return rows.length;
  }

  async listActiveForUser(userId: string) {
    return this.db
      .select()
      .from(pushSubscriptions)
      .where(
        and(eq(pushSubscriptions.userId, userId), isNull(pushSubscriptions.revokedAt)),
      );
  }
}
