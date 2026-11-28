import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { messageTemplates } from "../../../db/schema/notifications.js";

export type MessageTemplateRecord = typeof messageTemplates.$inferSelect;

@Injectable()
export class MessageTemplateStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async listAll(): Promise<MessageTemplateRecord[]> {
    return this.db.select().from(messageTemplates);
  }

  async findByKey(key: string): Promise<MessageTemplateRecord | null> {
    const rows = await this.db
      .select()
      .from(messageTemplates)
      .where(eq(messageTemplates.key, key))
      .limit(1);
    return rows[0] ?? null;
  }

  async upsertBody(input: {
    key: string;
    body: string;
    updatedBy: string;
    afterWrite?: (
      tx: Parameters<Parameters<AppDatabase["transaction"]>[0]>[0],
      row: MessageTemplateRecord,
    ) => Promise<void>;
  }): Promise<MessageTemplateRecord> {
    return this.db.transaction(async (tx) => {
      const now = new Date();
      const existing = await tx
        .select()
        .from(messageTemplates)
        .where(eq(messageTemplates.key, input.key))
        .limit(1);
      let row: MessageTemplateRecord;
      if (existing[0]) {
        const [updated] = await tx
          .update(messageTemplates)
          .set({
            body: input.body,
            updatedAt: now,
            updatedBy: input.updatedBy,
          })
          .where(eq(messageTemplates.key, input.key))
          .returning();
        row = updated!;
      } else {
        const [inserted] = await tx
          .insert(messageTemplates)
          .values({
            key: input.key,
            body: input.body,
            updatedAt: now,
            updatedBy: input.updatedBy,
          })
          .returning();
        row = inserted!;
      }
      if (input.afterWrite) await input.afterWrite(tx, row);
      return row;
    });
  }

  async seedDefaults(defaults: Array<{ key: string; body: string }>): Promise<number> {
    let n = 0;
    for (const row of defaults) {
      const inserted = await this.db
        .insert(messageTemplates)
        .values({
          key: row.key,
          body: row.body,
          updatedAt: new Date(),
        })
        .onConflictDoNothing({ target: messageTemplates.key })
        .returning({ key: messageTemplates.key });
      n += inserted.length;
    }
    return n;
  }
}
