import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { notifications } from "../../../db/schema/notifications.js";

export type NotificationRecord = typeof notifications.$inferSelect;

@Injectable()
export class NotificationStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async listInApp(input: {
    userId: string;
    limit: number;
    cursorCreatedAt?: Date;
  }): Promise<NotificationRecord[]> {
    const conditions = [
      eq(notifications.userId, input.userId),
      eq(notifications.channel, "in_app"),
    ];
    if (input.cursorCreatedAt) {
      conditions.push(lt(notifications.createdAt, input.cursorCreatedAt));
    }
    return this.db
      .select()
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt))
      .limit(input.limit);
  }

  async countUnreadInApp(userId: string): Promise<number> {
    const rows = await this.db
      .select({ value: sql<number>`count(*)::int` })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.channel, "in_app"),
          isNull(notifications.readAt),
        ),
      );
    return Number(rows[0]?.value ?? 0);
  }

  async markRead(input: {
    userId: string;
    ids?: string[];
    now: Date;
  }): Promise<number> {
    const conditions = [
      eq(notifications.userId, input.userId),
      eq(notifications.channel, "in_app"),
      isNull(notifications.readAt),
    ];
    if (input.ids?.length) {
      conditions.push(inArray(notifications.id, input.ids));
    }
    const updated = await this.db
      .update(notifications)
      .set({ readAt: input.now, updatedAt: input.now })
      .where(and(...conditions))
      .returning({ id: notifications.id });
    return updated.length;
  }
}
