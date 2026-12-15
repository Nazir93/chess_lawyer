import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { AppEnv } from "../../../env.js";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { idempotencyKeys, outboxMessages } from "../../../db/schema/infra.js";
import { notifications } from "../../../db/schema/notifications.js";
import { newId } from "../../../db/uuid.js";
import { UsersLookupStore } from "../../auth/index.js";
import { applicationNotifyText, templateForTopic } from "../domain/bot-copy.js";
import { TelegramBotClient } from "../infra/telegram-bot.client.js";

const TOPICS = [
  "application.submitted",
  "application.needs_info",
  "application.approved",
  "application.rejected",
] as const;

@Injectable()
export class ApplicationOutboxConsumer {
  private readonly log = new Logger(ApplicationOutboxConsumer.name);

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly bot: TelegramBotClient,
    private readonly users: UsersLookupStore,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  /** Drain a batch of unpublished application outbox rows. */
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
        await this.processRow(row);
        done += 1;
      } catch (error) {
        this.log.warn(
          `outbox ${row.id} failed: ${error instanceof Error ? error.message : "unknown"}`,
        );
      }
    }
    return done;
  }

  private async processRow(row: typeof outboxMessages.$inferSelect): Promise<void> {
    const payload = row.payload as {
      applicationId?: string;
      userId?: string;
      status?: string;
      reason?: string;
      idempotencyKey?: string;
    };
    const userId = payload.userId;
    if (!userId) {
      await this.markPublished(row.id);
      return;
    }
    const idem = payload.idempotencyKey ?? `${row.topic}:${row.id}`;

    const claimed = await this.db
      .insert(idempotencyKeys)
      .values({
        id: newId(),
        key: idem,
        userId,
        operation: "notify.application",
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

    if (claimed.length === 0) {
      await this.markPublished(row.id);
      return;
    }

    const template = templateForTopic(row.topic);
    const text = applicationNotifyText(row.topic, payload.reason);
    const appOrigin = this.config.get("APP_ORIGIN", { infer: true });
    const now = new Date();

    const botNotificationId = newId();
    const inAppNotificationId = newId();

    const sharedPayload = {
      outboxId: row.id,
      idempotencyKey: idem,
      text,
      applicationId: payload.applicationId,
      link: { kind: "application" as const },
    };
    await this.db.insert(notifications).values([
      {
        id: botNotificationId,
        userId,
        channel: "bot",
        template,
        payload: sharedPayload,
        deliveryStatus: "pending",
        attempts: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: inAppNotificationId,
        userId,
        channel: "in_app",
        template,
        payload: sharedPayload,
        deliveryStatus: "sent",
        attempts: 1,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    const telegramId = await this.users.findTelegramIdByUserId(userId);
    if (telegramId == null) {
      await this.db
        .update(notifications)
        .set({ deliveryStatus: "skipped", attempts: 1, updatedAt: new Date() })
        .where(eq(notifications.id, botNotificationId));
      await this.markPublished(row.id);
      return;
    }

    const result = await this.bot.sendMessage({
      chatId: telegramId,
      text,
      replyMarkup: {
        inline_keyboard: [
          [
            {
              text: "Открыть приложение",
              web_app: { url: appOrigin.replace(/\/$/, "") },
            },
          ],
        ],
      },
    });

    if (result.ok) {
      await this.db
        .update(notifications)
        .set({ deliveryStatus: "sent", attempts: 1, updatedAt: new Date() })
        .where(eq(notifications.id, botNotificationId));
      await this.markPublished(row.id);
      return;
    }

    const desc = (result.description ?? "").toLowerCase();
    const skipped =
      desc.includes("bot was blocked") ||
      desc.includes("chat not found") ||
      desc.includes("user is deactivated") ||
      result.error_code === 403;

    await this.db
      .update(notifications)
      .set({
        deliveryStatus: skipped ? "skipped" : "failed",
        attempts: 1,
        updatedAt: new Date(),
      })
      .where(eq(notifications.id, botNotificationId));

    // Mark published even on skip/fail so we don't tight-loop; retries later via attempts job.
    await this.markPublished(row.id);
  }

  private async markPublished(id: string): Promise<void> {
    await this.db
      .update(outboxMessages)
      .set({ publishedAt: new Date() })
      .where(eq(outboxMessages.id, id));
  }
}
