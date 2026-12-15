import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { eq } from "drizzle-orm";
import type { AppEnv } from "../../../env.js";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { idempotencyKeys } from "../../../db/schema/infra.js";
import { notifications } from "../../../db/schema/notifications.js";
import { newId } from "../../../db/uuid.js";
import { UsersLookupStore } from "../../auth/index.js";
import { ProfileSeedService } from "../../profiles/index.js";
import { TelegramBotClient } from "../infra/telegram-bot.client.js";
import { shouldSendBot } from "../domain/event-notify.js";
import { pushNotificationCopy, shouldSendPush } from "../domain/push-eligibility.js";
import { PushService } from "./push.service.js";

@Injectable()
export class NotifyDispatchService {
  private readonly log = new Logger(NotifyDispatchService.name);

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly bot: TelegramBotClient,
    private readonly users: UsersLookupStore,
    private readonly config: ConfigService<AppEnv, true>,
    private readonly profiles: ProfileSeedService,
    private readonly push: PushService,
  ) {}

  /**
   * Idempotent bot + in_app + optional push delivery.
   * Returns whether this call claimed the key.
   */
  async dispatch(input: {
    userId: string;
    operation: string;
    idempotencyKey: string;
    template: string;
    text: string;
    eventRemindersPref?: boolean;
    eventTitle?: string;
    outboxId?: string;
    eventId?: string;
    applicationId?: string;
    announcementId?: string;
    link?:
      | { kind: "application" }
      | { kind: "event"; eventId: string }
      | { kind: "announcement"; announcementId: string };
    /** When set, overrides default bot/push eligibility (spec 0029 matrix). */
    channelOverride?: { bot?: boolean; push?: boolean };
  }): Promise<{ claimed: boolean }> {
    const claimed = await this.db
      .insert(idempotencyKeys)
      .values({
        id: newId(),
        key: input.idempotencyKey,
        userId: input.userId,
        operation: input.operation,
        response: { outboxId: input.outboxId ?? null },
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
      return { claimed: false };
    }

    const prefs = await this.profiles.getNotificationPrefs(input.userId);
    const eventRemindersPref = input.eventRemindersPref ?? prefs.eventReminders;

    const activeSubs = await this.push.listActive(input.userId);
    const hasSubscription = activeSubs.length > 0 && this.push.isConfigured();
    const sendBot =
      input.channelOverride?.bot ??
      shouldSendBot({
        template: input.template,
        eventRemindersPref,
      });
    const sendPush =
      input.channelOverride?.push !== undefined
        ? input.channelOverride.push && hasSubscription
        : shouldSendPush({
            template: input.template,
            webPushPref: prefs.webPush,
            eventRemindersPref,
            hasSubscription,
          });

    const now = new Date();
    const botNotificationId = newId();
    const inAppNotificationId = newId();
    const pushNotificationId = newId();
    const appOrigin = this.config.get("APP_ORIGIN", { infer: true });
    const pushCopy = pushNotificationCopy({
      template: input.template,
      eventTitle: input.eventTitle,
    });

    const sharedPayload = {
      outboxId: input.outboxId,
      idempotencyKey: input.idempotencyKey,
      text: input.text,
      ...(input.eventId ? { eventId: input.eventId } : {}),
      ...(input.applicationId ? { applicationId: input.applicationId } : {}),
      ...(input.announcementId ? { announcementId: input.announcementId } : {}),
      ...(input.link ? { link: input.link } : {}),
    };

    const rows: (typeof notifications.$inferInsert)[] = [
      {
        id: botNotificationId,
        userId: input.userId,
        channel: "bot",
        template: input.template,
        payload: sharedPayload,
        deliveryStatus: sendBot ? "pending" : "skipped",
        attempts: sendBot ? 0 : 1,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: inAppNotificationId,
        userId: input.userId,
        channel: "in_app",
        template: input.template,
        payload: sharedPayload,
        deliveryStatus: "sent",
        attempts: 1,
        createdAt: now,
        updatedAt: now,
      },
    ];

    if (sendPush) {
      rows.push({
        id: pushNotificationId,
        userId: input.userId,
        channel: "push",
        template: input.template,
        payload: {
          ...sharedPayload,
          title: pushCopy.title,
          body: pushCopy.body,
        },
        deliveryStatus: "pending",
        attempts: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    await this.db.insert(notifications).values(rows);

    if (sendBot) {
      const telegramId = await this.users.findTelegramIdByUserId(input.userId);
      if (telegramId == null) {
        await this.db
          .update(notifications)
          .set({
            deliveryStatus: "skipped",
            attempts: 1,
            updatedAt: new Date(),
          })
          .where(eq(notifications.id, botNotificationId));
      } else {
        const markup = {
          inline_keyboard: [
            [
              {
                text: "Открыть приложение",
                web_app: { url: appOrigin.replace(/\/$/, "") },
              },
            ],
          ],
        };
        let result = await this.bot.sendMessage({
          chatId: telegramId,
          text: input.text,
          replyMarkup: markup,
        });
        if (
          !result.ok &&
          result.error_code === 429 &&
          typeof result.parameters?.retry_after === "number"
        ) {
          const waitMs = Math.min(
            60_000,
            Math.max(0, result.parameters.retry_after) * 1000,
          );
          await new Promise((r) => setTimeout(r, waitMs));
          result = await this.bot.sendMessage({
            chatId: telegramId,
            text: input.text,
            replyMarkup: markup,
          });
        }

        if (result.ok) {
          await this.db
            .update(notifications)
            .set({
              deliveryStatus: "sent",
              attempts: 1,
              updatedAt: new Date(),
            })
            .where(eq(notifications.id, botNotificationId));
        } else {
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

          if (!skipped) {
            this.log.warn(
              `bot send failed for ${input.userId}: ${result.description ?? result.error_code}`,
            );
          }
        }
      }
    }

    if (sendPush) {
      const pushResult = await this.push.sendToUser({
        userId: input.userId,
        title: pushCopy.title,
        body: pushCopy.body,
        url: "/",
      });
      const status =
        pushResult.sent > 0 ? "sent" : pushResult.failed > 0 ? "failed" : "skipped";
      await this.db
        .update(notifications)
        .set({
          deliveryStatus: status,
          attempts: 1,
          updatedAt: new Date(),
        })
        .where(eq(notifications.id, pushNotificationId));
    }

    return { claimed: true };
  }
}
