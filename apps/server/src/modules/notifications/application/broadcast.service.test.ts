import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictException, UnprocessableEntityException } from "@nestjs/common";
import { BroadcastService } from "./broadcast.service.js";

function makeService(opts?: {
  existingIdem?: {
    id: string;
    recipientEstimate: number;
    title: string;
    body: string;
    reason: string;
  } | null;
}) {
  const existing = opts?.existingIdem;
  const selectChain = {
    from: vi.fn(() => ({
      where: vi.fn(() => ({
        limit: vi.fn(async () =>
          existing
            ? [
                {
                  response: existing,
                },
              ]
            : [],
        ),
      })),
    })),
  };
  const insertChain = {
    values: vi.fn(() => ({
      onConflictDoNothing: vi.fn(() => ({
        returning: vi.fn(async () => [{ id: "idem-row" }]),
      })),
    })),
  };
  const tx = {
    insert: vi.fn(() => insertChain),
  };
  const db = {
    select: vi.fn(() => selectChain),
    transaction: vi.fn(async (fn: (t: typeof tx) => Promise<void>) => {
      await fn(tx);
    }),
  };
  // After first select (existing check), replay path uses select again
  let selectCalls = 0;
  db.select.mockImplementation(() => {
    selectCalls += 1;
    if (selectCalls === 1 && existing) {
      return selectChain;
    }
    if (selectCalls > 1) {
      return {
        from: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: vi.fn(async () => [
              {
                response: existing ?? {
                  id: "outbox-1",
                  recipientEstimate: 3,
                  title: "T",
                  body: "B",
                  reason: "club_notice",
                },
              },
            ]),
          })),
        })),
      };
    }
    return selectChain;
  });

  const membership = {
    countActive: vi.fn(async () => 3),
  };
  const audit = { write: vi.fn(async () => undefined) };
  const service = new BroadcastService(
    db as never,
    membership as never,
    audit as never,
  );
  return { service, db, membership, audit, tx, insertChain };
}

describe("BroadcastService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("preview returns active count", async () => {
    // covers: AC-5
    const { service, membership } = makeService();
    await expect(service.preview()).resolves.toEqual({ recipientEstimate: 3 });
    expect(membership.countActive).toHaveBeenCalled();
  });

  it("sendTest outbox onlyUserIds is the actor (AC-6)", async () => {
    const { service, tx, insertChain, audit } = makeService();
    const result = await service.sendTest(
      {
        reason: "club_notice",
        note: "n",
        title: "t",
        body: "b",
      },
      "actor-admin-id",
    );
    expect(result.recipientEstimate).toBe(1);
    const calls = insertChain.values.mock.calls as unknown as Array<
      [{ payload?: { onlyUserIds?: string[] } }]
    >;
    expect(calls[0]?.[0]?.payload?.onlyUserIds).toEqual(["actor-admin-id"]);
    expect(tx.insert).toHaveBeenCalled();
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "actor-admin-id",
        metadata: expect.objectContaining({ test: true, estimate: 1 }),
      }),
      tx,
    );
  });

  it("requires Idempotency-Key", async () => {
    // covers: AC-5
    const { service } = makeService();
    await expect(
      service.send(
        {
          reason: "club_notice",
          note: "n",
          title: "t",
          body: "b",
        },
        "admin",
        "   ",
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it("replays stored response for same key", async () => {
    // covers: AC-5
    const stored = {
      id: "outbox-stored",
      recipientEstimate: 7,
      title: "T",
      body: "B",
      reason: "club_notice",
    };
    const { service, db } = makeService({ existingIdem: stored });
    const result = await service.send(
      {
        reason: "club_notice",
        note: "n",
        title: "T",
        body: "B",
      },
      "admin",
      "key-1",
    );
    expect(result).toEqual({ id: "outbox-stored", recipientEstimate: 7 });
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it("409 when same key used with different body", async () => {
    // covers: AC-5
    const stored = {
      id: "outbox-stored",
      recipientEstimate: 7,
      title: "T",
      body: "B",
      reason: "club_notice",
    };
    const { service } = makeService({ existingIdem: stored });
    await expect(
      service.send(
        {
          reason: "club_notice",
          note: "n",
          title: "T",
          body: "OTHER",
        },
        "admin",
        "key-1",
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("sends new broadcast with outbox and audit", async () => {
    // covers: AC-5
    const { service, db, audit, tx } = makeService({ existingIdem: null });
    // After txn, second select returns response
    let n = 0;
    db.select.mockImplementation(() => {
      n += 1;
      if (n === 1) {
        return {
          from: vi.fn(() => ({
            where: vi.fn(() => ({
              limit: vi.fn(async () => []),
            })),
          })),
        };
      }
      return {
        from: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: vi.fn(async () => [
              {
                response: {
                  id: "new-outbox",
                  recipientEstimate: 3,
                  title: "Hello",
                  body: "World",
                  reason: "safety",
                },
              },
            ]),
          })),
        })),
      };
    });
    const result = await service.send(
      {
        reason: "safety",
        note: "ops",
        title: "Hello",
        body: "World",
      },
      "admin",
      "key-new",
    );
    expect(result.id).toBe("new-outbox");
    expect(result.recipientEstimate).toBe(3);
    expect(db.transaction).toHaveBeenCalled();
    expect(tx.insert).toHaveBeenCalled();
    expect(audit.write).toHaveBeenCalled();
  });
});
