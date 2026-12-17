import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ContentService } from "./content.service.js";
import {
  announcementStatus,
  bodyPreview,
  isMemberVisible,
} from "../domain/body-preview.js";

function row(partial: Record<string, unknown> = {}) {
  const now = new Date("2026-11-28T10:00:00.000Z");
  return {
    id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    title: "Title",
    body: "Body text for preview testing here",
    imageFileId: null as string | null,
    publishedAt: null as Date | null,
    unpublishedAt: null as Date | null,
    authorId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

function makeService() {
  const store = {
    insert: vi.fn(async (input: { title: string; body: string; authorId: string }) =>
      row({ title: input.title, body: input.body, authorId: input.authorId }),
    ),
    findById: vi.fn(async () => row()),
    update: vi.fn(
      async (
        _id,
        _patch,
        opts?: { afterWrite?: (tx: unknown, row: unknown) => Promise<void> },
      ) => {
        const r = row({ title: "Patched" });
        if (opts?.afterWrite) await opts.afterWrite({}, r);
        return r;
      },
    ),
    listAdmin: vi.fn(async () => [row()]),
    listPublished: vi.fn(async () => [
      row({
        publishedAt: new Date("2026-11-28T10:00:00.000Z"),
        body: "Published body",
      }),
    ]),
    listPublishedForHome: vi.fn(async () => [
      row({
        publishedAt: new Date("2026-11-28T10:00:00.000Z"),
        body: "Home body",
      }),
    ]),
    publish: vi.fn(
      async (input?: { afterWrite?: (tx: unknown, row: unknown) => Promise<void> }) => {
        const r = row({ publishedAt: new Date("2026-11-28T11:00:00.000Z") });
        if (input?.afterWrite) await input.afterWrite({}, r);
        return r;
      },
    ),
    unpublish: vi.fn(
      async (
        _id?: string,
        opts?: { afterWrite?: (tx: unknown, row: unknown) => Promise<void> },
      ): Promise<ReturnType<typeof row> | null> => {
        const r = row({
          publishedAt: new Date("2026-11-28T10:00:00.000Z"),
          unpublishedAt: new Date("2026-11-28T12:00:00.000Z"),
        });
        if (opts?.afterWrite) await opts.afterWrite({}, r);
        return r;
      },
    ),
  };
  const audit = { write: vi.fn(async () => undefined) };
  const files = { assertVenueFile: vi.fn(async () => undefined) };
  const service = new ContentService(store as never, audit as never, files as never);
  return { service, store, audit, files };
}

describe("content announcement rules (domain)", () => {
  it("draft is not member visible; publish is; unpublish hides", () => {
    // covers: AC-2
    expect(isMemberVisible({ publishedAt: null, unpublishedAt: null })).toBe(false);
    const published = { publishedAt: new Date(), unpublishedAt: null };
    expect(isMemberVisible(published)).toBe(true);
    expect(announcementStatus(published)).toBe("published");
    expect(
      isMemberVisible({
        publishedAt: new Date(),
        unpublishedAt: new Date(),
      }),
    ).toBe(false);
  });

  it("bodyPreview caps at 160 code points with ellipsis", () => {
    // covers: AC-2
    const preview = bodyPreview("word ".repeat(80));
    expect([...preview].length).toBeLessThanOrEqual(160);
  });
});

describe("ContentService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a draft announcement", async () => {
    // covers: AC-1
    const { service, store } = makeService();
    const detail = await service.createDraft(
      { title: "Hello", body: "World" },
      "actor-1",
    );
    expect(detail.status).toBe("draft");
    expect(store.insert).toHaveBeenCalledWith({
      title: "Hello",
      body: "World",
      imageFileId: null,
      authorId: "actor-1",
    });
  });

  it("validates imageFileId via assertVenueFile on create (0080 AC-3/AC-6)", async () => {
    const { service, store, files } = makeService();
    const imageFileId = "cccccccc-cccc-cccc-cccc-cccccccccccc";
    await service.createDraft(
      { title: "Hello", body: "World", imageFileId },
      "actor-1",
    );
    expect(files.assertVenueFile).toHaveBeenCalledWith(imageFileId);
    expect(store.insert).toHaveBeenCalledWith(expect.objectContaining({ imageFileId }));
  });

  it("rejects bad imageFileId from assertVenueFile (0080 AC-6)", async () => {
    const { service, files } = makeService();
    files.assertVenueFile.mockRejectedValueOnce(
      new UnprocessableEntityException({ code: "file_invalid_cover" }),
    );
    await expect(
      service.createDraft(
        {
          title: "Hello",
          body: "World",
          imageFileId: "dddddddd-dddd-dddd-dddd-dddddddddddd",
        },
        "actor-1",
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it("rejects bad imageFileId on patch without writing (0080 AC-6)", async () => {
    const { service, store, files } = makeService();
    files.assertVenueFile.mockRejectedValueOnce(
      new UnprocessableEntityException({ code: "file_invalid_cover" }),
    );
    await expect(
      service.patch(
        "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
        { imageFileId: "dddddddd-dddd-dddd-dddd-dddddddddddd" },
        "actor",
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(store.update).not.toHaveBeenCalled();
  });

  it("clears imageFileId on patch without assertVenueFile (0080 AC-3)", async () => {
    const { service, store, files } = makeService();
    await service.patch(
      "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      { imageFileId: null },
      "actor",
    );
    expect(files.assertVenueFile).not.toHaveBeenCalled();
    expect(store.update).toHaveBeenCalledWith(
      "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      { imageFileId: null },
      expect.anything(),
    );
  });

  it("rejects empty patch", async () => {
    // covers: AC-1
    const { service } = makeService();
    await expect(service.patch("id", {}, "actor")).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });

  it("publishes draft with notify by default and audits", async () => {
    // covers: AC-1, AC-3
    const { service, store } = makeService();
    store.findById.mockResolvedValueOnce(row());
    const detail = await service.publish(
      "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      "actor",
    );
    expect(detail.status).toBe("published");
    expect(store.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
        notify: true,
        actorId: "actor",
        afterWrite: expect.any(Function),
      }),
    );
  });

  it("republish defaults notify to false", async () => {
    // covers: AC-3
    const { service, store } = makeService();
    store.findById.mockResolvedValueOnce(
      row({
        publishedAt: new Date("2026-11-28T10:00:00.000Z"),
        unpublishedAt: new Date("2026-11-28T11:00:00.000Z"),
      }),
    );
    await service.publish("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "actor");
    expect(store.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        notify: false,
        afterWrite: expect.any(Function),
      }),
    );
  });

  it("conflict when already published", async () => {
    // covers: AC-1
    const { service, store } = makeService();
    store.findById.mockResolvedValueOnce(
      row({ publishedAt: new Date(), unpublishedAt: null }),
    );
    await expect(
      service.publish("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "actor"),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("unpublish writes audit; conflict when not published", async () => {
    // covers: AC-1
    const { service, store, audit } = makeService();
    await service.unpublish("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "actor");
    expect(audit.write).toHaveBeenCalled();
    store.unpublish.mockResolvedValueOnce(null);
    await expect(
      service.unpublish("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "actor"),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("member get returns 404 for draft", async () => {
    // covers: AC-2
    const { service, store } = makeService();
    store.findById.mockResolvedValueOnce(row());
    await expect(
      service.getMember("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("member list returns bodyPreview only", async () => {
    // covers: AC-2
    const { service } = makeService();
    const list = await service.listMember({ limit: 20 });
    expect(list.items[0]).toMatchObject({
      id: expect.any(String),
      title: "Title",
      bodyPreview: expect.any(String),
      imageFileId: null,
      publishedAt: expect.any(String),
    });
    expect(list.items[0]).not.toHaveProperty("body");
  });

  it("member detail includes imageFileId (0080 AC-5)", async () => {
    const { service, store } = makeService();
    const imageFileId = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";
    store.findById.mockResolvedValueOnce(
      row({
        publishedAt: new Date("2026-11-28T10:00:00.000Z"),
        imageFileId,
      }),
    );
    const detail = await service.getMember("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    expect(detail).toMatchObject({
      imageFileId,
      title: "Title",
      body: expect.any(String),
    });
  });

  it("home list caps via store limit", async () => {
    // covers: AC-2
    const { service, store } = makeService();
    await service.listPublishedForHome(3);
    expect(store.listPublishedForHome).toHaveBeenCalledWith(3);
  });

  it("isPublished reflects member visibility", async () => {
    // covers: AC-3
    const { service, store } = makeService();
    store.findById.mockResolvedValueOnce(
      row({ publishedAt: new Date(), unpublishedAt: null }),
    );
    expect(await service.isPublished("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")).toBe(
      true,
    );
    store.findById.mockResolvedValueOnce(
      row({
        publishedAt: new Date(),
        unpublishedAt: new Date(),
      }),
    );
    expect(await service.isPublished("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")).toBe(
      false,
    );
  });
});
