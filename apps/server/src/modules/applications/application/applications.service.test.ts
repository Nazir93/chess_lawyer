import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictException, ForbiddenException } from "@nestjs/common";
import { ApplicationsService } from "./applications.service.js";

describe("ApplicationsService.create AC-1", () => {
  const store = {
    findLatestByUser: vi.fn(),
    listInviteIdsForUser: vi.fn(),
    insertDraft: vi.fn(),
    findById: vi.fn(),
  };
  const invites = { listRedemptionsForUser: vi.fn() };
  const consents = { hasCurrentConsents: vi.fn() };
  const membership = { grantOnApprove: vi.fn() };
  const profiles = { ensureMemberProfile: vi.fn() };
  const audit = { write: vi.fn() };

  let service: ApplicationsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ApplicationsService(
      store as never,
      invites as never,
      consents as never,
      membership as never,
      profiles as never,
      audit as never,
    );
  });

  it("returns application_already_open for candidate with open draft", async () => {
    store.findLatestByUser.mockResolvedValue({
      id: "a1",
      status: "draft",
      userId: "u1",
    });

    await expect(
      service.create({ userId: "u1", principalBase: "candidate" }),
    ).rejects.toMatchObject({
      response: { code: "application_already_open" },
    });
    expect(store.insertDraft).not.toHaveBeenCalled();
  });

  it("returns application_forbidden for approved without membership", async () => {
    store.findLatestByUser.mockResolvedValue({
      id: "a1",
      status: "approved",
      userId: "u1",
    });

    await expect(
      service.create({ userId: "u1", principalBase: "candidate" }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("creates draft for visitor with unused redemption", async () => {
    store.findLatestByUser.mockResolvedValue(null);
    store.listInviteIdsForUser.mockResolvedValue([]);
    invites.listRedemptionsForUser.mockResolvedValue([
      { id: "r1", inviteId: "inv1", redeemedAt: new Date() },
    ]);
    store.insertDraft.mockImplementation(async (_input, after) => {
      const row = {
        id: "a1",
        userId: "u1",
        inviteId: "inv1",
        status: "draft",
        candidateData: {},
        decisionReason: null,
        submittedAt: null,
        decidedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      if (after) await after({}, row);
      return row;
    });

    const result = await service.create({
      userId: "u1",
      principalBase: "visitor",
    });
    expect(result.status).toBe("draft");
    expect(store.insertDraft).toHaveBeenCalled();
  });

  it("ConflictException type for already open", async () => {
    store.findLatestByUser.mockResolvedValue({
      id: "a1",
      status: "submitted",
      userId: "u1",
    });
    await expect(
      service.create({ userId: "u1", principalBase: "visitor" }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("decide rejects self-review", async () => {
    store.findById.mockResolvedValue({
      id: "a1",
      userId: "same",
      status: "submitted",
    });
    await expect(
      service.decide({
        id: "a1",
        actorId: "same",
        action: "approve",
        reason: "ok",
      }),
    ).rejects.toMatchObject({ response: { code: "application_self_review" } });
  });

  it("decide rejects empty reason", async () => {
    await expect(
      service.decide({
        id: "a1",
        actorId: "admin",
        action: "reject",
        reason: "   ",
      }),
    ).rejects.toMatchObject({ response: { code: "validation_error" } });
  });
});
