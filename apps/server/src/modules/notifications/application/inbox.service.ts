import { Injectable } from "@nestjs/common";
import { inboxCopy, linkFromPayload } from "../domain/inbox.js";
import { NotificationStore } from "../infra/notification.store.js";

@Injectable()
export class InboxService {
  constructor(private readonly store: NotificationStore) {}

  async list(userId: string, input: { limit?: number; cursor?: string }) {
    const limit = Math.min(Math.max(input.limit ?? 30, 1), 50);
    let cursorCreatedAt: Date | undefined;
    if (input.cursor) {
      const d = new Date(input.cursor);
      if (!Number.isNaN(d.getTime())) cursorCreatedAt = d;
    }
    const [rows, unreadCount] = await Promise.all([
      this.store.listInApp({ userId, limit: limit + 1, cursorCreatedAt }),
      this.store.countUnreadInApp(userId),
    ]);
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    return {
      items: page.map((row) => {
        const payload = (row.payload ?? {}) as Record<string, unknown>;
        const copy = inboxCopy(row.template, payload);
        return {
          id: row.id,
          template: row.template,
          title: copy.title,
          body: copy.body,
          link: linkFromPayload(row.template, payload),
          readAt: row.readAt?.toISOString() ?? null,
          createdAt: row.createdAt.toISOString(),
        };
      }),
      unreadCount,
      nextCursor: hasMore && last ? last.createdAt.toISOString() : null,
    };
  }

  async markRead(userId: string, ids?: string[]) {
    const marked = await this.store.markRead({
      userId,
      ids,
      now: new Date(),
    });
    return { marked };
  }
}
