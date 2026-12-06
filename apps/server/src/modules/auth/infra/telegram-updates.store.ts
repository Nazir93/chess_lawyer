import { Inject, Injectable } from "@nestjs/common";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { telegramUpdates } from "../../../db/schema/auth.js";

/**
 * Durable claim of a Telegram update_id (PK). Returns true when this process
 * inserted the row (first sight); false when the id was already claimed.
 */
@Injectable()
export class TelegramUpdatesStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async claim(updateId: number): Promise<boolean> {
    const inserted = await this.db
      .insert(telegramUpdates)
      .values({ updateId, receivedAt: new Date() })
      .onConflictDoNothing({ target: telegramUpdates.updateId })
      .returning({ updateId: telegramUpdates.updateId });
    return inserted.length > 0;
  }
}
