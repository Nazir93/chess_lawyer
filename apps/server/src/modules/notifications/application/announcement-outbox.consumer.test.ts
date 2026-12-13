import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuditActions } from "../../audit/index.js";
import { AnnouncementOutboxConsumer } from "./announcement-outbox.consumer.js";

describe("AnnouncementOutboxConsumer", () => {
  beforeEach(() => vi.clearAllMocks());

  function makeConsumer(opts?: {
    published?: boolean;
    row?: {
      id: string;
      topic: string;
      payload: Record<string, unknown>;
      publishedAt: Date | null;
    };
  }) {
    const markPublished = vi.fn(async (_id?: string) => undefined);
    const updatePayload = vi.fn(async (_payload?: unknown) => undefined);
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: vi.fn(async () => [
              opts?.row ?? {
                id: "outbox-1",
                topic: "announcement.published",
                payload: {
                  announcementId: "ann-1",
                  title: "T",
                  body: "B",
                  idempotencyKey: "k",
                },
                publishedAt: null,
              },
            ]),
          })),
        })),
      })),
      update: vi.fn(() => ({
        set: vi.fn(() => ({
          where: vi.fn(async () => {
            markPublished();
            return [];
          }),
        })),
      })),
    };
    // Prefer tracking mark via update call
    db.update = vi.fn(() => ({
      set: vi.fn((vals: { publishedAt?: Date; payload?: unknown }) => ({
        where: vi.fn(async () => {
          if (vals.publishedAt) markPublished();
          else updatePayload(vals.payload);
          return [];
        }),
      })),
    }));

    const dispatch = { dispatch: vi.fn(async () => ({ claimed: true })) };
    const content = {
      isPublished: vi.fn(async () => opts?.published !== false),
    };
    const membership = {
      listActiveUserIds: vi.fn(async () => ["u1", "u2"]),
    };
    const profiles = {
      getNotificationPrefs: vi.fn(async () => ({
        eventReminders: true,
        webPush: true,
      })),
    };
    const templates = {
      render: vi.fn(async () => "rendered"),
    };
    const audit = { write: vi.fn(async () => undefined) };
    const consumer = new AnnouncementOutboxConsumer(
      db as never,
      dispatch as never,
      content as never,
      membership as never,
      profiles as never,
      templates as never,
      audit as never,
    );
    return {
      consumer,
      dispatch,
      content,
      membership,
      templates,
      markPublished,
      audit,
    };
  }

  it("skips fan-out when announcement unpublished before consume", async () => {
    // covers: AC-3
    const { consumer, dispatch, content, markPublished } = makeConsumer({
      published: false,
    });
    const n = await consumer.drain();
    expect(n).toBe(1);
    expect(content.isPublished).toHaveBeenCalledWith("ann-1");
    expect(dispatch.dispatch).not.toHaveBeenCalled();
    expect(markPublished).toHaveBeenCalled();
  });

  it("limits a test broadcast to onlyUserIds and never lists the club (AC-6)", async () => {
    const { consumer, dispatch, membership, audit } = makeConsumer({
      row: {
        id: "outbox-test",
        topic: "broadcast.requested",
        payload: {
          reason: "club_news",
          title: "t",
          body: "b",
          actorId: "actor-1",
          onlyUserIds: ["actor-1"],
          idempotencyKey: "broadcast.test:outbox-test",
        },
        publishedAt: null,
      },
    });
    const n = await consumer.drain();
    expect(n).toBe(1);
    expect(membership.listActiveUserIds).not.toHaveBeenCalled();
    expect(dispatch.dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "actor-1" }),
    );
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        action: AuditActions.BROADCAST_DELIVERED,
        actorId: "actor-1",
      }),
    );
  });

  it("dispatches to active members when published", async () => {
    // covers: AC-3
    const { consumer, dispatch, templates, markPublished } = makeConsumer({
      published: true,
    });
    const n = await consumer.drain();
    expect(n).toBe(1);
    expect(templates.render).toHaveBeenCalled();
    expect(dispatch.dispatch).toHaveBeenCalledTimes(2);
    expect(markPublished).toHaveBeenCalled();
  });
});
