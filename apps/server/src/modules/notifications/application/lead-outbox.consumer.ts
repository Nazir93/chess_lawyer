import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { AppEnv } from "../../../env.js";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { idempotencyKeys, outboxMessages } from "../../../db/schema/infra.js";
import { notifications } from "../../../db/schema/notifications.js";
import { newId } from "../../../db/uuid.js";
import { UsersLookupStore } from "../../auth/index.js";
import { TelegramBotClient } from "../infra/telegram-bot.client.js";

const TOPICS = ["lead.created"] as const;

@Injectable()
export class LeadOutboxConsumer {
  private readonly log = new Logger(LeadOutboxConsumer.name);

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly bot: TelegramBotClient,
    private readonly users: UsersLookupStore,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  async drain(limit = 20): Promise<number> {
    const rows = await this.db
      .select()
      .from(outboxMessages)
      .where(
        and(
          isNull(outboxMessages.publishedAt),
          inArray(outboxMessages.topic, [...TOPICS]),
        ),
      )
      .limit(limit);

    let done = 0;
    for (const row of rows) {
      try {
        await this.processLeadCreated(row);
        done += 1;
      } catch (error) {
        this.log.warn(
          `lead outbox ${row.id} failed: ${error instanceof Error ? error.message : "unknown"}`,
        );
      }
    }
    return done;
  }

  private async processLeadCreated(
    row: typeof outboxMessages.$inferSelect,
  ): Promise<void> {
    const payload = row.payload as {
      leadId?: string;
      idempotencyKey?: string;
    };
    const leadId = payload.leadId;
    if (!leadId) {
      await this.markPublished(row.id);
      return;
    }

    const recipients = await this.users.listAdminTelegramRecipients();
    const adminOrigin = this.config.get("ADMIN_ORIGIN", { infer: true });
    const text =
      "Новая заявка интереса с сайта. Откройте раздел заявок интереса в админке.";
    const link = `${adminOrigin.replace(/\/$/, "")}/#leads/${leadId}`;

    for (const recipient of recipients) {
      const idem =
        payload.idempotencyKey ?? `lead.created:${leadId}:${recipient.userId}`;
      const claimed = await this.db
        .insert(idempotencyKeys)
        .values({
          id: newId(),
          key: idem,
          userId: recipient.userId,
          operation: "notify.lead",
          response: { outboxId: row.id },
        })
        .onConflictDoNothing({
          target: [
            idempotencyKeys.userId,
            idempotencyKeys.operation,
            idempotencyKeys.key,
          ],
        })
        .returning({ id: idempotencyKeys.id });
      if (claimed.length === 0) continue;

      const notificationId = newId();
      const now = new Date();
      await this.db.insert(notifications).values({
        id: notificationId,
        userId: recipient.userId,
        channel: "bot",
        template: "lead.created",
        payload: { outboxId: row.id, leadId, text, link },
        deliveryStatus: "pending",
        attempts: 0,
        createdAt: now,
        updatedAt: now,
      });

      const result = await this.bot.sendMessage({
        chatId: recipient.telegramId,
        text: `${text}\n${link}`,
      });
      await this.db
        .update(notifications)
        .set({
          deliveryStatus: result.ok ? "sent" : "failed",
          attempts: 1,
          updatedAt: new Date(),
        })
        .where(eq(notifications.id, notificationId));
    }

    await this.markPublished(row.id);
  }

  private async markPublished(id: string): Promise<void> {
    await this.db
      .update(outboxMessages)
      .set({ publishedAt: new Date() })
      .where(eq(outboxMessages.id, id));
  }
}
