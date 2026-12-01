import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenException } from "@nestjs/common";
import { MembershipService } from "./membership.service.js";

describe("MembershipService", () => {
  const store = {
    findByUserId: vi.fn(),
    insertGrant: vi.fn(),
    listAdmin: vi.fn(),
    findById: vi.fn(),
    updateStatus: vi.fn(),
  };
  const settings = {
    getBusinessRule: vi.fn().mockResolvedValue({ prefix: "LCC-", pad: 4 }),
  };
  const audit = { write: vi.fn() };
  const sessions = { revokeAll: vi.fn() };
  const config = {
    get: vi.fn().mockReturnValue("local"),
  };
  const db = {
    transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn({})),
  };

  let service: MembershipService;

  beforeEach(() => {
    vi.clearAllMocks();
    config.get.mockReturnValue("local");
    service = new MembershipService(
      store as never,
      settings as never,
      audit as never,
      sessions as never,
      config as never,
      db as never,
    );
  });

  it("grantOnApprove returns existing membership without insert", async () => {
    const existing = { id: "m1", userId: "u1", number: "LCC-0001" };
    store.findByUserId.mockResolvedValue(existing);
    const tx = {};
    const row = await service.grantOnApprove({
      userId: "u1",
      applicationId: "a1",
      actorId: "admin",
      tx: tx as never,
    });
    expect(row).toBe(existing);
    expect(store.insertGrant).not.toHaveBeenCalled();
  });

  it("grantOnApprove inserts and audits", async () => {
    store.findByUserId.mockResolvedValue(null);
    store.insertGrant.mockResolvedValue({
      id: "m2",
      userId: "u1",
      number: "LCC-0002",
    });
    const tx = {};
    const row = await service.grantOnApprove({
      userId: "u1",
      applicationId: "a1",
      actorId: "admin",
      tx: tx as never,
    });
    expect(row.number).toBe("LCC-0002");
    expect(store.insertGrant).toHaveBeenCalled();
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "MEMBERSHIP_GRANT",
        entityId: "m2",
      }),
      tx,
    );
  });

  it("getHomeForUser rejects non-active membership", async () => {
    store.findByUserId.mockResolvedValue(null);
    await expect(service.getHomeForUser("u1", "Ann")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("ensureGrantedForDemo refuses outside local/staging", async () => {
    config.get.mockReturnValue("production");
    await expect(
      service.ensureGrantedForDemo({ userId: "u1", actorId: "admin" }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it("ensureGrantedForDemo grants on local via transaction", async () => {
    store.findByUserId.mockResolvedValue(null);
    store.insertGrant.mockResolvedValue({
      id: "m3",
      userId: "u1",
      number: "LCC-0003",
    });
    const row = await service.ensureGrantedForDemo({
      userId: "u1",
      actorId: "admin",
    });
    expect(row.number).toBe("LCC-0003");
    expect(db.transaction).toHaveBeenCalled();
  });

  it("getHomeForUser returns empty section stubs", async () => {
    store.findByUserId.mockResolvedValue({
      number: "LCC-0003",
      status: "active",
      honorary: false,
    });
    const home = await service.getHomeForUser("u1", "Ann");
    expect(home.displayName).toBe("Ann");
    expect(home.membershipNumber).toBe("LCC-0003");
    expect(home.sections.upcomingEvents).toEqual([]);
    expect(home.sections.announcements).toEqual([]);
  });
});
