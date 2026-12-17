import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, isNotNull, isNull, lt, or } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { announcements } from "../../../db/schema/content.js";
import { outboxMessages } from "../../../db/schema/infra.js";
import { newId } from "../../../db/uuid.js";

export type AnnouncementRecord = typeof announcements.$inferSelect;

@Injectable()
export class AnnouncementStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async insert(input: {
    title: string;
    body: string;
    imageFileId?: string | null;
    authorId: string;
  }): Promise<AnnouncementRecord> {
    const now = new Date();
    const [row] = await this.db
      .insert(announcements)
      .values({
        id: newId(),
        title: input.title,
        body: input.body,
        imageFileId: input.imageFileId ?? null,
        authorId: input.authorId,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return row!;
  }

  async findById(id: string): Promise<AnnouncementRecord | null> {
    const rows = await this.db
      .select()
      .from(announcements)
      .where(eq(announcements.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async update(
    id: string,
    patch: { title?: string; body?: string; imageFileId?: string | null },
    opts?: {
      afterWrite?: (
        tx: Parameters<Parameters<AppDatabase["transaction"]>[0]>[0],
        row: AnnouncementRecord,
      ) => Promise<void>;
    },
  ): Promise<AnnouncementRecord | null> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(announcements)
        .set({ ...patch, updatedAt: new Date() })
        .where(eq(announcements.id, id))
        .returning();
      if (!row) return null;
      if (opts?.afterWrite) await opts.afterWrite(tx, row);
      return row;
    });
  }

  async listAdmin(input: {
    status?: "draft" | "published" | "unpublished";
    limit: number;
    cursor?: { createdAt: Date; id: string } | null;
  }): Promise<AnnouncementRecord[]> {
    const conditions = [];
    if (input.status === "draft") {
      conditions.push(isNull(announcements.publishedAt));
    } else if (input.status === "published") {
      conditions.push(
        and(isNotNull(announcements.publishedAt), isNull(announcements.unpublishedAt)),
      );
    } else if (input.status === "unpublished") {
      conditions.push(isNotNull(announcements.unpublishedAt));
    }
    if (input.cursor) {
      conditions.push(
        or(
          lt(announcements.createdAt, input.cursor.createdAt),
          and(
            eq(announcements.createdAt, input.cursor.createdAt),
            lt(announcements.id, input.cursor.id),
          ),
        ),
      );
    }
    const where =
      conditions.length === 0
        ? undefined
        : conditions.length === 1
          ? conditions[0]
          : and(...conditions);
    return this.db
      .select()
      .from(announcements)
      .where(where)
      .orderBy(desc(announcements.createdAt), desc(announcements.id))
      .limit(input.limit);
  }

  async listPublished(input: {
    limit: number;
    cursor?: { publishedAt: Date; id: string } | null;
  }): Promise<AnnouncementRecord[]> {
    const visible = and(
      isNotNull(announcements.publishedAt),
      isNull(announcements.unpublishedAt),
    );
    const where = input.cursor
      ? and(
          visible,
          or(
            lt(announcements.publishedAt, input.cursor.publishedAt),
            and(
              eq(announcements.publishedAt, input.cursor.publishedAt),
              lt(announcements.id, input.cursor.id),
            ),
          ),
        )
      : visible;
    return this.db
      .select()
      .from(announcements)
      .where(where)
      .orderBy(desc(announcements.publishedAt), desc(announcements.id))
      .limit(input.limit);
  }

  async listPublishedForHome(limit: number): Promise<AnnouncementRecord[]> {
    return this.listPublished({ limit });
  }

  async publish(input: {
    id: string;
    notify: boolean;
    actorId: string;
    afterWrite?: (
      tx: Parameters<Parameters<AppDatabase["transaction"]>[0]>[0],
      row: AnnouncementRecord,
    ) => Promise<void>;
  }): Promise<AnnouncementRecord | null> {
    return this.db.transaction(async (tx) => {
      const current = await tx
        .select()
        .from(announcements)
        .where(eq(announcements.id, input.id))
        .limit(1);
      const row = current[0];
      if (!row) return null;
      if (row.publishedAt && !row.unpublishedAt) return null;

      const publishedAt = new Date();
      const [updated] = await tx
        .update(announcements)
        .set({
          publishedAt,
          unpublishedAt: null,
          updatedAt: publishedAt,
          authorId: row.authorId ?? input.actorId,
        })
        .where(
          and(
            eq(announcements.id, input.id),
            or(
              isNull(announcements.publishedAt),
              isNotNull(announcements.unpublishedAt),
            ),
          ),
        )
        .returning();
      if (!updated) return null;

      if (input.notify) {
        const idem = `announcement.published:${updated.id}:${publishedAt.toISOString()}`;
        await tx.insert(outboxMessages).values({
          id: newId(),
          topic: "announcement.published",
          payload: {
            announcementId: updated.id,
            title: updated.title,
            body: updated.body,
            publishedAt: publishedAt.toISOString(),
            idempotencyKey: idem,
          },
        });
      }
      if (input.afterWrite) await input.afterWrite(tx, updated);
      return updated;
    });
  }

  async unpublish(
    id: string,
    opts?: {
      afterWrite?: (
        tx: Parameters<Parameters<AppDatabase["transaction"]>[0]>[0],
        row: AnnouncementRecord,
      ) => Promise<void>;
    },
  ): Promise<AnnouncementRecord | null> {
    return this.db.transaction(async (tx) => {
      const now = new Date();
      const [row] = await tx
        .update(announcements)
        .set({ unpublishedAt: now, updatedAt: now })
        .where(
          and(
            eq(announcements.id, id),
            isNotNull(announcements.publishedAt),
            isNull(announcements.unpublishedAt),
          ),
        )
        .returning();
      if (!row) return null;
      if (opts?.afterWrite) await opts.afterWrite(tx, row);
      return row;
    });
  }
}
