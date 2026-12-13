import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { outboxMessages } from "../../../db/schema/infra.js";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { ContentService } from "../../content/index.js";
import { MembershipService } from "../../membership/index.js";
import { ProfileSeedService } from "../../profiles/index.js";
import {
  shouldSendBroadcastBot,
  shouldSendBroadcastPush,
  shouldSendClubBot,
  shouldSendClubPush,
  truncateBotText,
  type BroadcastReason,
} from "../domain/channel-matrix.js";
import { MessageTemplatesService } from "./message-templates.service.js";
import { NotifyDispatchService } from "./notify-dispatch.service.js";

const TOPICS = ["announcement.published", "broadcast.requested"] as const;
const CHUNK = 25;

@Injectable()
export class AnnouncementOutboxConsumer {
  private readonly log = new Logger(AnnouncementOutboxConsumer.name);

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly dispatch: NotifyDispatchService,
    private readonly content: ContentService,
    private readonly membership: MembershipService,
    private readonly profiles: ProfileSeedService,
    private readonly templates: MessageTemplatesService,
    private readonly audit: AuditWriter,
  ) {}

  async drain(limit = 10): Promise<number> {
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
        const finished = await this.processRow(row);
        if (finished) done += 1;
      } catch (error) {
        this.log.warn(
          `announcement outbox ${row.id} failed: ${error instanceof Error ? error.message : "unknown"}`,
        );
      }
    }
    return done;
  }

  /** @returns true when the outbox row was fully completed this tick */
  private async processRow(row: typeof outboxMessages.$inferSelect): Promise<boolean> {
    if (row.topic === "announcement.published") {
      return this.processAnnouncement(row);
    }
    return this.processBroadcast(row);
  }

  private async processAnnouncement(
    row: typeof outboxMessages.$inferSelect,
  ): Promise<boolean> {
    const payload = row.payload as {
      announcementId?: string;
      title?: string;
      body?: string;
      idempotencyKey?: string;
      cursorUserId?: string | null;
    };
    const announcementId = payload.announcementId;
    if (!announcementId) {
      await this.markPublished(row.id);
      return true;
    }
    const still = await this.content.isPublished(announcementId);
    if (!still) {
      await this.markPublished(row.id);
      return true;
    }

    const title = payload.title?.trim() || "Объявление";
    const body = payload.body ?? "";
    const rendered = await this.templates.render("club.announcement", {
      title,
      body,
    });
    const text = truncateBotText(rendered);
    const baseKey = payload.idempotencyKey ?? `announcement.published:${row.id}`;

    const userIds = await this.membership.listActiveUserIds({
      cursorUserId: payload.cursorUserId ?? null,
      limit: CHUNK,
    });
    if (userIds.length === 0) {
      await this.markPublished(row.id);
      return true;
    }
    for (const userId of userIds) {
      const prefs = await this.profiles.getNotificationPrefs(userId);
      await this.dispatch.dispatch({
        userId,
        operation: "notify.announcement",
        idempotencyKey: `${baseKey}:${userId}`,
        template: "club.announcement",
        text,
        eventTitle: title,
        outboxId: row.id,
        announcementId,
        link: { kind: "announcement", announcementId },
        channelOverride: {
          bot: shouldSendClubBot(prefs),
          push: shouldSendClubPush(prefs),
        },
      });
    }
    if (userIds.length < CHUNK) {
      await this.markPublished(row.id);
      return true;
    }
    const nextCursor = userIds[userIds.length - 1]!;
    await this.db
      .update(outboxMessages)
      .set({
        payload: sql`jsonb_set(COALESCE(${outboxMessages.payload}, '{}'::jsonb), '{cursorUserId}', to_jsonb(${nextCursor}::text))`,
      })
      .where(eq(outboxMessages.id, row.id));
    return false;
  }

  private async processBroadcast(
    row: typeof outboxMessages.$inferSelect,
  ): Promise<boolean> {
    const payload = row.payload as {
      reason?: BroadcastReason;
      title?: string;
      body?: string;
      actorId?: string;
      idempotencyKey?: string;
      cursorUserId?: string | null;
      onlyUserIds?: string[];
      sent?: number;
      skipped?: number;
      failed?: number;
    };
    const reason = payload.reason ?? "other";
    const title = payload.title?.trim() || "Сообщение";
    const body = payload.body ?? "";
    const rendered = await this.templates.render("broadcast.manual", {
      title,
      body,
    });
    const text = truncateBotText(rendered);
    const baseKey = payload.idempotencyKey ?? `broadcast.requested:${row.id}`;

    let sent = payload.sent ?? 0;
    let skipped = payload.skipped ?? 0;
    let failed = payload.failed ?? 0;

    const userIds = payload.onlyUserIds?.length
      ? payload.onlyUserIds
      : await this.membership.listActiveUserIds({
          cursorUserId: payload.cursorUserId ?? null,
          limit: CHUNK,
        });
    if (userIds.length === 0) {
      await this.finishBroadcast(row.id, payload.actorId ?? null, {
        sent,
        skipped,
        failed,
        reason,
      });
      return true;
    }
    for (const userId of userIds) {
      try {
        const prefs = await this.profiles.getNotificationPrefs(userId);
        const result = await this.dispatch.dispatch({
          userId,
          operation: "notify.broadcast",
          idempotencyKey: `${baseKey}:${userId}`,
          template: "broadcast.manual",
          text,
          eventTitle: title,
          outboxId: row.id,
          channelOverride: {
            bot: shouldSendBroadcastBot(reason, prefs),
            push: shouldSendBroadcastPush(reason, prefs),
          },
        });
        if (result.claimed) sent += 1;
        else skipped += 1;
      } catch {
        failed += 1;
      }
    }
    if (payload.onlyUserIds?.length || userIds.length < CHUNK) {
      await this.finishBroadcast(row.id, payload.actorId ?? null, {
        sent,
        skipped,
        failed,
        reason,
      });
      return true;
    }
    const nextCursor = userIds[userIds.length - 1]!;
    await this.db
      .update(outboxMessages)
      .set({
        payload: {
          ...payload,
          cursorUserId: nextCursor,
          sent,
          skipped,
          failed,
        },
      })
      .where(eq(outboxMessages.id, row.id));
    return false;
  }

  private async finishBroadcast(
    id: string,
    actorId: string | null,
    counts: {
      sent: number;
      skipped: number;
      failed: number;
      reason: string;
    },
  ): Promise<void> {
    await this.audit.write({
      actorId,
      action: AuditActions.BROADCAST_DELIVERED,
      entityType: "broadcasts",
      entityId: id,
      metadata: counts,
    });
    await this.markPublished(id);
  }

  private async markPublished(id: string): Promise<void> {
    await this.db
      .update(outboxMessages)
      .set({ publishedAt: new Date() })
      .where(eq(outboxMessages.id, id));
  }
}
