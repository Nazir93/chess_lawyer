import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { AppEnv } from "../../../env.js";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { outboxMessages } from "../../../db/schema/infra.js";
import { UsersLookupStore } from "../../auth/index.js";
import { EventsService } from "../../events/index.js";
import { TelegramBotClient } from "../infra/telegram-bot.client.js";
import { NotifyDispatchService } from "./notify-dispatch.service.js";
import { PushService } from "./push.service.js";

const TOPICS = [
  "membership.suspended",
  "membership.terminated",
  "membership.restored",
] as const;

type Payload = {
  membershipId?: string;
  userId?: string;
  number?: string;
  to?: string;
  reason?: string;
};

@Injectable()
export class MembershipOutboxConsumer {
  private readonly log = new Logger(MembershipOutboxConsumer.name);

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly notify: NotifyDispatchService,
    private readonly events: EventsService,
    private readonly users: UsersLookupStore,
    private readonly bot: TelegramBotClient,
    private readonly config: ConfigService<AppEnv, true>,
    private readonly push: PushService,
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

    let n = 0;
    for (const row of rows) {
      try {
        await this.processRow(row);
        n += 1;
      } catch (error) {
        this.log.warn(
          `outbox ${row.id} failed: ${error instanceof Error ? error.message : "unknown"}`,
        );
      }
    }
    return n;
  }

  private async processRow(row: typeof outboxMessages.$inferSelect): Promise<void> {
    const payload = (row.payload ?? {}) as Payload;
    const userId = payload.userId;
    const membershipId = payload.membershipId;
    if (!userId || !membershipId) {
      await this.markPublished(row.id);
      return;
    }

    const texts: Record<(typeof TOPICS)[number], string> = {
      "membership.suspended":
        "Ваше членство в Lawyer Chess Club приостановлено. Закрытый доступ недоступен.",
      "membership.terminated": "Ваше членство в Lawyer Chess Club прекращено.",
      "membership.restored":
        "Ваше членство в Lawyer Chess Club восстановлено. Снова можете пользоваться приложением.",
    };
    const topic = row.topic as (typeof TOPICS)[number];
    const text = texts[topic] ?? "Статус членства изменён.";
    const skipMemberNotify = Boolean(
      (payload as { skipMemberNotify?: boolean }).skipMemberNotify,
    );

    if (!skipMemberNotify) {
      await this.notify.dispatch({
        userId,
        operation: topic,
        idempotencyKey: row.id,
        template: topic,
        text,
        outboxId: row.id,
      });
    }

    if (topic === "membership.suspended" || topic === "membership.terminated") {
      await this.push.revokeAllForUser(userId);
      await this.events.cancelUpcomingForMember(membershipId);
      await this.kickFromClubChat(userId);
    }

    await this.markPublished(row.id);
  }

  private async kickFromClubChat(userId: string): Promise<void> {
    const chatId = this.config.get("TELEGRAM_CLUB_CHAT_ID", { infer: true });
    if (!chatId) return;
    const tg = await this.users.findTelegramIdByUserId(userId);
    if (!tg) return;
    await this.bot.banChatMember({ chatId, telegramUserId: tg });
  }

  private async markPublished(id: string): Promise<void> {
    await this.db
      .update(outboxMessages)
      .set({ publishedAt: new Date() })
      .where(eq(outboxMessages.id, id));
  }
}
