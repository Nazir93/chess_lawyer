import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { outboxMessages } from "../../../db/schema/infra.js";
import { EventsService } from "../../events/index.js";
import { MembershipService } from "../../membership/index.js";
import { ProfileSeedService } from "../../profiles/index.js";
import {
  shouldSendClubBot,
  shouldSendClubPush,
  truncateBotText,
} from "../domain/channel-matrix.js";
import {
  eventNotifyText,
  templateForEventTopic,
  type EventNotifyTopic,
} from "../domain/event-notify.js";
import { MessageTemplatesService } from "./message-templates.service.js";
import { NotifyDispatchService } from "./notify-dispatch.service.js";

const EVENT_TOPICS: EventNotifyTopic[] = [
  "event.cancelled",
  "event.updated",
  "event.reminder",
  "registration.created",
  "registration.cancelled",
  "registration.waitlisted",
  "seat_offer.created",
];

const TOPICS = [...EVENT_TOPICS, "event.announce"] as const;
const CHUNK = 25;

@Injectable()
export class EventOutboxConsumer {
  private readonly log = new Logger(EventOutboxConsumer.name);

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly dispatch: NotifyDispatchService,
    private readonly events: EventsService,
    private readonly membership: MembershipService,
    private readonly profiles: ProfileSeedService,
    private readonly templates: MessageTemplatesService,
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
        if (row.topic === "event.announce") {
          const finished = await this.processAnnounce(row);
          if (finished) done += 1;
        } else {
          await this.processRow(row);
          done += 1;
        }
      } catch (error) {
        this.log.warn(
          `event outbox ${row.id} failed: ${error instanceof Error ? error.message : "unknown"}`,
        );
      }
    }
    return done;
  }

  private async processAnnounce(
    row: typeof outboxMessages.$inferSelect,
  ): Promise<boolean> {
    const payload = row.payload as {
      eventId?: string;
      title?: string;
      venue?: string;
      address?: string;
      startAt?: string;
      format?: string;
      timeControl?: string;
      registerUrl?: string;
      idempotencyKey?: string;
      cursorUserId?: string | null;
    };
    const eventId = payload.eventId;
    if (!eventId) {
      await this.markPublished(row.id);
      return true;
    }

    try {
      const detail = await this.events.getAdmin(eventId);
      if (detail.status !== "published" && detail.status !== "registration_closed") {
        this.log.warn(
          `event.announce ${row.id} skipped: event ${eventId} status=${detail.status}`,
        );
        await this.markPublished(row.id);
        return true;
      }
    } catch {
      this.log.warn(`event.announce ${row.id} skipped: event ${eventId} missing`);
      await this.markPublished(row.id);
      return true;
    }

    const rendered = await this.templates.render("event.announce", {
      title: payload.title ?? "",
      venue: payload.venue ?? "",
      address: payload.address ?? "",
      startAt: payload.startAt ?? "",
      format: payload.format ?? "",
      timeControl: payload.timeControl ?? "",
      registerUrl: payload.registerUrl ?? "",
    });
    const text = truncateBotText(rendered);
    const eventTitle = payload.title?.trim() || "мероприятие";
    const baseKey = payload.idempotencyKey ?? `event.announce:${row.id}`;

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
        operation: "notify.event",
        idempotencyKey: `${baseKey}:${userId}`,
        template: "event.announce",
        text,
        eventTitle,
        outboxId: row.id,
        eventId,
        link: { kind: "event", eventId },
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

  private async processRow(row: typeof outboxMessages.$inferSelect): Promise<void> {
    const topic = row.topic as EventNotifyTopic;
    const payload = row.payload as {
      eventId?: string;
      title?: string;
      startAt?: string;
      reason?: string | null;
      membershipId?: string;
      userId?: string;
      hoursBefore?: number;
      idempotencyKey?: string;
      registrationId?: string;
    };

    const recipients = await this.resolveRecipients(topic, payload);
    let eventTitle = payload.title?.trim() || "";
    let startAtIso = payload.startAt;
    let venueName = "";
    let address = "";
    let format = "";
    let timeControl = "";
    if (payload.eventId) {
      try {
        const detail = await this.events.getAdmin(payload.eventId);
        eventTitle = eventTitle || detail.title;
        startAtIso = startAtIso || detail.startAt;
        venueName = detail.venue?.name ?? detail.venueName ?? "";
        address = detail.venue?.address ?? "";
        format = detail.type ?? "";
        timeControl = detail.tournament?.timeControl ?? "";
      } catch {
        /* event may be gone */
      }
    }
    if (!eventTitle) eventTitle = "мероприятие";
    const hoursBefore = payload.hoursBefore;
    const template = templateForEventTopic(topic, hoursBefore);
    const startAtDisplay = startAtIso
      ? new Date(startAtIso).toLocaleString("ru-RU", {
          timeZone: "Europe/Moscow",
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";
    let text = eventNotifyText({
      topic,
      hoursBefore,
      eventTitle,
      startAtIso: startAtDisplay || startAtIso,
    });
    if (topic === "event.cancelled") {
      try {
        const reason = payload.reason?.trim() || "";
        text = await this.templates.render("event.cancelled", {
          title: eventTitle,
          startAt: startAtDisplay,
          reason: reason ? ` ${reason}` : "",
          venue: venueName,
          address,
          format,
          timeControl,
        });
      } catch (err) {
        this.log.warn(
          `event.cancelled template render failed: ${err instanceof Error ? err.message : "unknown"}`,
        );
        /* keep hard coded fallback from eventNotifyText */
      }
    }

    for (const userId of recipients) {
      const idem =
        payload.idempotencyKey && recipients.length === 1
          ? payload.idempotencyKey
          : `${payload.idempotencyKey ?? `${topic}:${row.id}`}:${userId}`;
      const prefs = await this.profiles.getNotificationPrefs(userId);
      const eventId = payload.eventId;
      await this.dispatch.dispatch({
        userId,
        operation: "notify.event",
        idempotencyKey: idem,
        template,
        text,
        eventRemindersPref: prefs.eventReminders,
        eventTitle,
        outboxId: row.id,
        eventId,
        link: eventId ? { kind: "event", eventId } : undefined,
      });
    }

    await this.markPublished(row.id);
  }

  private async resolveRecipients(
    topic: EventNotifyTopic,
    payload: {
      eventId?: string;
      membershipId?: string;
      userId?: string;
    },
  ): Promise<string[]> {
    if (topic === "event.cancelled" || topic === "event.updated") {
      if (!payload.eventId) return [];
      const rows = await this.events.listNotifyRecipients(payload.eventId);
      return [...new Set(rows.map((r) => r.userId))];
    }

    if (payload.userId) return [payload.userId];
    if (payload.membershipId) {
      const userId = await this.membership.findUserIdByMembershipId(
        payload.membershipId,
      );
      return userId ? [userId] : [];
    }
    return [];
  }

  private async markPublished(id: string): Promise<void> {
    await this.db
      .update(outboxMessages)
      .set({ publishedAt: new Date() })
      .where(eq(outboxMessages.id, id));
  }
}
