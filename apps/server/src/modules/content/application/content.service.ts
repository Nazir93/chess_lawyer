import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { FilesService } from "../../files/index.js";
import {
  announcementStatus,
  bodyPreview,
  isMemberVisible,
} from "../domain/body-preview.js";
import {
  AnnouncementStore,
  type AnnouncementRecord,
} from "../infra/announcement.store.js";

@Injectable()
export class ContentService {
  constructor(
    private readonly store: AnnouncementStore,
    private readonly audit: AuditWriter,
    private readonly files: FilesService,
  ) {}

  async createDraft(
    input: { title: string; body: string; imageFileId?: string | null },
    actorId: string,
  ) {
    if (input.imageFileId) {
      await this.files.assertVenueFile(input.imageFileId);
    }
    const row = await this.store.insert({
      title: input.title,
      body: input.body,
      imageFileId: input.imageFileId ?? null,
      authorId: actorId,
    });
    return toDetail(row);
  }

  async listAdmin(input: {
    status?: "draft" | "published" | "unpublished";
    limit: number;
    cursor?: string | null;
  }) {
    const cursor = decodeCreatedCursor(input.cursor);
    const rows = await this.store.listAdmin({
      status: input.status,
      limit: input.limit + 1,
      cursor,
    });
    const page = rows.slice(0, input.limit);
    const next =
      rows.length > input.limit ? encodeCreatedCursor(page[page.length - 1]!) : null;
    return { items: page.map(toDetail), nextCursor: next };
  }

  async patch(
    id: string,
    input: { title?: string; body?: string; imageFileId?: string | null },
    actorId: string,
  ) {
    if (
      input.title === undefined &&
      input.body === undefined &&
      input.imageFileId === undefined
    ) {
      throw new UnprocessableEntityException({
        code: "announcement_empty_patch",
        message: "At least one field is required",
      });
    }
    if (input.imageFileId) {
      await this.files.assertVenueFile(input.imageFileId);
    }
    const changed: string[] = [];
    if (input.title !== undefined) changed.push("title");
    if (input.body !== undefined) changed.push("body");
    if (input.imageFileId !== undefined) changed.push("imageFileId");
    const row = await this.store.update(id, input, {
      afterWrite: async (tx) => {
        await this.audit.write(
          {
            actorId,
            action: AuditActions.ANNOUNCEMENT_UPDATE,
            entityType: "announcements",
            entityId: id,
            metadata: { fields: changed },
          },
          tx,
        );
      },
    });
    if (!row) {
      throw new NotFoundException({
        code: "announcement_not_found",
        message: "Announcement not found",
      });
    }
    return toDetail(row);
  }

  async publish(id: string, actorId: string, notifyOverride?: boolean) {
    const current = await this.store.findById(id);
    if (!current) {
      throw new NotFoundException({
        code: "announcement_not_found",
        message: "Announcement not found",
      });
    }
    if (current.publishedAt && !current.unpublishedAt) {
      throw new ConflictException({
        code: "announcement_already_published",
        message: "Announcement is already published",
      });
    }
    const isRepublish = current.unpublishedAt != null;
    const notify = notifyOverride ?? !isRepublish;
    const row = await this.store.publish({
      id,
      notify,
      actorId,
      afterWrite: async (tx) => {
        await this.audit.write(
          {
            actorId,
            action: AuditActions.ANNOUNCEMENT_PUBLISH,
            entityType: "announcements",
            entityId: id,
            metadata: { notify },
          },
          tx,
        );
      },
    });
    if (!row) {
      throw new ConflictException({
        code: "announcement_already_published",
        message: "Announcement is already published",
      });
    }
    return toDetail(row);
  }

  async unpublish(id: string, actorId: string) {
    const row = await this.store.unpublish(id, {
      afterWrite: async (tx) => {
        await this.audit.write(
          {
            actorId,
            action: AuditActions.ANNOUNCEMENT_UNPUBLISH,
            entityType: "announcements",
            entityId: id,
            metadata: {},
          },
          tx,
        );
      },
    });
    if (!row) {
      throw new ConflictException({
        code: "announcement_not_published",
        message: "Announcement is not published",
      });
    }
    return toDetail(row);
  }

  async listPublishedForHome(limit: number) {
    const rows = await this.store.listPublishedForHome(limit);
    return rows.map(toHomeItem);
  }

  async listMember(input: { limit: number; cursor?: string | null }) {
    const cursor = decodePublishedCursor(input.cursor);
    const rows = await this.store.listPublished({
      limit: input.limit + 1,
      cursor,
    });
    const page = rows.slice(0, input.limit);
    const next =
      rows.length > input.limit ? encodePublishedCursor(page[page.length - 1]!) : null;
    return {
      items: page.map((r) => ({
        id: r.id,
        title: r.title,
        bodyPreview: bodyPreview(r.body),
        imageFileId: r.imageFileId ?? null,
        publishedAt: r.publishedAt!.toISOString(),
      })),
      nextCursor: next,
    };
  }

  async getMember(id: string) {
    const row = await this.store.findById(id);
    if (!row || !isMemberVisible(row)) {
      throw new NotFoundException({
        code: "announcement_not_found",
        message: "Announcement not found",
      });
    }
    return {
      id: row.id,
      title: row.title,
      body: row.body,
      bodyPreview: bodyPreview(row.body),
      imageFileId: row.imageFileId ?? null,
      publishedAt: row.publishedAt!.toISOString(),
    };
  }

  /** Public read for notifications consumer (unpublish race). */
  async isPublished(id: string): Promise<boolean> {
    const row = await this.store.findById(id);
    return row != null && isMemberVisible(row);
  }
}

function toDetail(row: AnnouncementRecord) {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    imageFileId: row.imageFileId ?? null,
    status: announcementStatus(row),
    publishedAt: row.publishedAt?.toISOString() ?? null,
    unpublishedAt: row.unpublishedAt?.toISOString() ?? null,
    authorId: row.authorId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toHomeItem(row: AnnouncementRecord) {
  return {
    id: row.id,
    title: row.title,
    publishedAt: row.publishedAt!.toISOString(),
    bodyPreview: bodyPreview(row.body),
  };
}

function encodeCreatedCursor(row: AnnouncementRecord): string {
  return `${row.createdAt.toISOString()}|${row.id}`;
}

function decodeCreatedCursor(
  cursor?: string | null,
): { createdAt: Date; id: string } | null {
  if (!cursor) return null;
  const [iso, id] = cursor.split("|");
  if (!iso || !id) return null;
  const createdAt = new Date(iso);
  if (Number.isNaN(createdAt.getTime())) return null;
  return { createdAt, id };
}

function encodePublishedCursor(row: AnnouncementRecord): string {
  return `${row.publishedAt!.toISOString()}|${row.id}`;
}

function decodePublishedCursor(
  cursor?: string | null,
): { publishedAt: Date; id: string } | null {
  if (!cursor) return null;
  const [iso, id] = cursor.split("|");
  if (!iso || !id) return null;
  const publishedAt = new Date(iso);
  if (Number.isNaN(publishedAt.getTime())) return null;
  return { publishedAt, id };
}
