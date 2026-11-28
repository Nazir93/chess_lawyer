import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { outboxMessages } from "../../../db/schema/infra.js";
import { EventsService } from "../../events/index.js";
import { MembershipService } from "../../membership/index.js";
import { ProfileSeedService } from "../../profiles/index.js";
import {
  eventNotifyText,
  templateForEventTopic,
  type EventNotifyTopic,
} from "../domain/event-notify.js";
import { NotifyDispatchService } from "./notify-dispatch.service.js";

const TOPICS: EventNotifyTopic[] = [
  "event.cancelled",
  "event.updated",
  "event.reminder",
  "registration.created",
  "registration.cancelled",
  "registration.waitlisted",
  "seat_offer.created",
];

@Injectable()
export class EventOutboxConsumer {
  private readonly log = new Logger(EventOutboxConsumer.name);

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly dispatch: NotifyDispatchService,
    private readonly events: EventsService,
    private readonly membership: MembershipService,
    private readonly profiles: ProfileSeedService,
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
        await this.processRow(row);
        done += 1;
      } catch (error) {
        this.log.warn(
          `event outbox ${row.id} failed: ${error instanceof Error ? error.message : "unknown"}`,
        );
      }
    }
    return done;
  }

  private async processRow(row: typeof outboxMessages.$inferSelect): Promise<void> {
    const topic = row.topic as EventNotifyTopic;
    const payload = row.payload as {
      eventId?: string;
      title?: string;
      startAt?: string;
      membershipId?: string;
      userId?: string;
      hoursBefore?: number;
      idempotencyKey?: string;
      registrationId?: string;
    };

    const recipients = await this.resolveRecipients(topic, payload);
    let eventTitle = payload.title?.trim() || "";
    let startAtIso = payload.startAt;
    if ((!eventTitle || !startAtIso) && payload.eventId) {
      try {
        const detail = await this.events.getAdmin(payload.eventId);
        eventTitle = eventTitle || detail.title;
        startAtIso = startAtIso || detail.startAt;
      } catch {
        /* event may be gone */
      }
    }
    if (!eventTitle) eventTitle = "мероприятие";
    const hoursBefore = payload.hoursBefore;
    const template = templateForEventTopic(topic, hoursBefore);
    const text = eventNotifyText({
      topic,
      hoursBefore,
      eventTitle,
      startAtIso,
    });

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
