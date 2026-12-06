import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpException, UnauthorizedException } from "@nestjs/common";
import { InvitesService } from "./invites.service.js";
import { RedeemConflictError } from "../infra/invite.store.js";

function makeService() {
  const store = {
    insert: vi.fn(),
    list: vi.fn(),
    revoke: vi.fn(),
    findById: vi.fn(),
    findByCodeHash: vi.fn(),
    hasRedemption: vi.fn(),
    listRedemptions: vi.fn(),
    redeemAtomic: vi.fn(),
  };
  const settings = {
    getBusinessRule: vi.fn(async (code: string) => {
      if (code === "BR01") return { days: 7 };
      if (code === "BR02") return { namedMaxUses: 1, groupMaxUses: 20 };
      if (code === "BR03") return { maxFails: 5, windowHours: 1 };
      throw new Error(`unknown ${code}`);
    }),
  };
  const fails = {
    isBlocked: vi.fn(async () => false),
    recordFailure: vi.fn(async () => ({ blocked: false, state: {} })),
    reset: vi.fn(async () => undefined),
  };
  const audit = { write: vi.fn(async () => undefined) };
  const config = {
    get: vi.fn((key: string) => {
      if (key === "INVITE_CODE_PEPPER") return "test-pepper";
      if (key === "APP_ORIGIN") return "https://app.test";
      if (key === "TELEGRAM_BOT_USERNAME") return "test_bot";
      return undefined;
    }),
  };

  const service = new InvitesService(
    store as never,
    settings as never,
    fails as never,
    audit as never,
    config as never,
  );
  return { service, store, settings, fails, audit, config };
}

function activeInvite(partial: Record<string, unknown> = {}) {
  const now = new Date();
  return {
    id: "11111111-1111-1111-1111-111111111111",
    codeHash: "hash",
    kind: "named" as const,
    intendedFor: null,
    createdBy: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    expiresAt: new Date(now.getTime() + 86_400_000),
    maxUses: 1,
    usedCount: 0,
    status: "active" as const,
    revokedAt: null,
    createdAt: now,
    ...partial,
  };
}

describe("InvitesService", () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  // covers: AC-1
  it("issues named invite with BR02 namedMaxUses and plaintext code once", async () => {
    const { service, store, audit } = makeService();
    const row = activeInvite({ maxUses: 1, kind: "named" });
    store.insert.mockImplementation(
      async (
        _input: unknown,
        after?: (tx: unknown, row: ReturnType<typeof activeInvite>) => Promise<void>,
      ) => {
        if (after) await after({}, row);
        return row;
      },
    );

    const result = await service.issue({
      kind: "named",
      intendedFor: "  Anna  ",
      actorId: row.createdBy!,
    });

    expect(store.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "named",
        maxUses: 1,
        intendedFor: "Anna",
      }),
      expect.any(Function),
    );
    expect(result.code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(result.startParam).toBe(`invite_${result.code}`);
    expect(result.maxUses).toBe(1);
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "INVITE_ISSUE" }),
      expect.anything(),
    );
  });

  // covers: AC-1
  it("caps group maxUses at BR02.groupMaxUses", async () => {
    const { service, store } = makeService();
    store.insert.mockImplementation(async (input: { maxUses: number }) =>
      activeInvite({ kind: "group", maxUses: input.maxUses }),
    );

    const result = await service.issue({
      kind: "group",
      maxUses: 99,
      actorId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    });

    expect(store.insert).toHaveBeenCalledWith(
      expect.objectContaining({ maxUses: 20 }),
      expect.any(Function),
    );
    expect(result.maxUses).toBe(20);
  });

  // covers: AC-3, AC-8
  it("redeems an active invite and returns next application", async () => {
    const { service, store, fails, audit } = makeService();
    const row = activeInvite();
    store.findByCodeHash.mockResolvedValue(row);
    store.hasRedemption.mockResolvedValue(false);
    store.redeemAtomic.mockImplementation(
      async (input: {
        after?: (
          tx: unknown,
          result: {
            invite: ReturnType<typeof activeInvite>;
            redemption: {
              id: string;
              inviteId: string;
              userId: string;
              redeemedAt: Date;
            };
          },
        ) => Promise<void>;
      }) => {
        const result = {
          invite: { ...row, usedCount: 1, status: "exhausted" },
          redemption: {
            id: "22222222-2222-2222-2222-222222222222",
            inviteId: row.id,
            userId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
            redeemedAt: new Date(),
          },
        };
        if (input.after) {
          await input.after(
            {
              insert: vi.fn(() => ({
                values: vi.fn(async () => undefined),
              })),
            },
            result as {
              invite: ReturnType<typeof activeInvite>;
              redemption: {
                id: string;
                inviteId: string;
                userId: string;
                redeemedAt: Date;
              };
            },
          );
        }
        return result;
      },
    );

    const result = await service.redeem({
      code: "plaintext-code",
      userId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
      ip: "127.0.0.1",
    });

    expect(result).toEqual({
      inviteId: row.id,
      kind: "named",
      next: "application",
    });
    expect(fails.reset).toHaveBeenCalledWith(
      expect.objectContaining({ scope: "invite_redeem", userKey: expect.any(String) }),
    );
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "INVITE_REDEEM" }),
      expect.anything(),
    );
  });

  // covers: AC-4
  it("rejects invalid code with invite_invalid and bumps fail counter", async () => {
    const { service, store, fails } = makeService();
    store.findByCodeHash.mockResolvedValue(null);

    await expect(
      service.redeem({
        code: "nope",
        userId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
        ip: "127.0.0.1",
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(fails.recordFailure).toHaveBeenCalled();
  });

  // covers: AC-4
  it("rejects expired invites", async () => {
    const { service, store } = makeService();
    store.findByCodeHash.mockResolvedValue(
      activeInvite({ expiresAt: new Date("2020-01-01T00:00:00Z") }),
    );
    store.hasRedemption.mockResolvedValue(false);

    try {
      await service.redeem({
        code: "old",
        userId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
        ip: "127.0.0.1",
      });
      expect.fail("expected throw");
    } catch (error) {
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect((error as UnauthorizedException).getResponse()).toMatchObject({
        code: "invite_expired",
      });
    }
  });

  // covers: AC-3 (idempotent same user)
  it("returns success when the user already redeemed (no fail bump)", async () => {
    const { service, store, fails } = makeService();
    const row = activeInvite();
    store.findByCodeHash.mockResolvedValue(row);
    store.hasRedemption.mockResolvedValue(true);

    const result = await service.redeem({
      code: "x",
      userId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
      ip: "127.0.0.1",
    });

    expect(result).toEqual({
      inviteId: row.id,
      kind: "named",
      next: "application",
    });
    expect(fails.recordFailure).not.toHaveBeenCalled();
    expect(store.redeemAtomic).not.toHaveBeenCalled();
  });

  // covers: AC-3
  it("treats unique conflict as idempotent success", async () => {
    const { service, store, fails } = makeService();
    const row = activeInvite();
    store.findByCodeHash.mockResolvedValue(row);
    store.hasRedemption.mockResolvedValue(false);
    store.redeemAtomic.mockRejectedValue(new RedeemConflictError());

    const result = await service.redeem({
      code: "x",
      userId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
      ip: "127.0.0.1",
    });

    expect(result.next).toBe("application");
    expect(fails.recordFailure).not.toHaveBeenCalled();
  });

  // covers: AC-6
  it("returns 429 when fail counter is locked", async () => {
    const { service, fails } = makeService();
    fails.isBlocked.mockResolvedValue(true);

    try {
      await service.redeem({
        code: "x",
        userId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
        ip: "127.0.0.1",
      });
      expect.fail("expected throw");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(429);
      expect((error as HttpException).getResponse()).toMatchObject({
        code: "rate_limited",
      });
    }
  });

  // covers: AC-2, AC-8
  it("revokes an active invite and writes audit", async () => {
    const { service, store, audit } = makeService();
    const revoked = activeInvite({ status: "revoked" });
    store.revoke.mockImplementation(
      async (
        _id: string,
        _at: Date,
        after?: (tx: unknown, row: ReturnType<typeof activeInvite>) => Promise<void>,
      ) => {
        if (after) await after({}, revoked);
        return revoked;
      },
    );

    await service.revoke(
      "11111111-1111-1111-1111-111111111111",
      "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    );

    expect(store.revoke).toHaveBeenCalled();
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "INVITE_REVOKE" }),
      expect.anything(),
    );
  });
});
