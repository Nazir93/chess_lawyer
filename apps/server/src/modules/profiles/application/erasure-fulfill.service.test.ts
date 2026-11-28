import {
  InternalServerErrorException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ErasureFulfillService } from "./erasure-fulfill.service.js";

function erasureRow(partial: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "erasure-1",
    userId: "user-1",
    status: "requested",
    requestedAt: new Date("2026-11-01T00:00:00.000Z"),
    dueAt: new Date("2026-12-01T00:00:00.000Z"),
    actorAdminId: null,
    rejectReason: null,
    ...partial,
  };
}

function makeService(opts?: {
  row?: Record<string, unknown> | null;
  hasAdminRole?: boolean;
  port?: {
    terminateForErasure: ReturnType<typeof vi.fn>;
    findNumberByUserId: ReturnType<typeof vi.fn>;
  } | null;
}) {
  const row = opts?.row === undefined ? erasureRow() : opts.row;
  const selectLimit = vi.fn(async () => (row ? [row] : []));
  const updateReturning = vi.fn(async () =>
    row ? [{ ...row, status: "updated" }] : [],
  );
  const updateSet = vi.fn(() => ({
    where: vi.fn(() => ({ returning: updateReturning })),
  }));
  const tx = {
    update: vi.fn(() => ({ set: updateSet })),
    insert: vi.fn(),
  };
  const db = {
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({
          limit: selectLimit,
        })),
      })),
    })),
    transaction: vi.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { write: vi.fn(async () => undefined) };
  const settings = {
    getBusinessRule: vi.fn(async () => ({ fulfillWithinDays: 30 })),
  };
  const roles = {
    userHasGlobalAdminRole: vi.fn(async () => opts?.hasAdminRole ?? false),
    revokeAllOrganizerGrants: vi.fn(async () => undefined),
  };
  const files = { softDelete: vi.fn(async () => undefined) };
  const signIn = { signOutEverywhere: vi.fn(async () => undefined) };
  const profileSeed = {
    getDisplayNames: vi.fn(async () => new Map([["user-1", "Name"]])),
  };
  const port =
    opts?.port === null
      ? undefined
      : (opts?.port ?? {
          terminateForErasure: vi.fn(async () => undefined),
          findNumberByUserId: vi.fn(async () => "LCC-1"),
        });

  const service = new ErasureFulfillService(
    db as never,
    audit as never,
    settings as never,
    roles as never,
    files as never,
    signIn as never,
    profileSeed as never,
    port as never,
  );
  return { service, db, audit, roles, files, signIn, port, tx, updateSet };
}

describe("ErasureFulfillService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects without reason with 422 (AC-5)", async () => {
    const { service } = makeService();
    await expect(
      service.patch("erasure-1", { status: "rejected" }, "admin-1"),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it("refuses done when target still has global admin role (AC-5)", async () => {
    const { service, roles } = makeService({ hasAdminRole: true });
    await expect(
      service.patch("erasure-1", { status: "done" }, "admin-1"),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "erasure_has_admin_role" }),
    });
    expect(roles.userHasGlobalAdminRole).toHaveBeenCalledWith("user-1");
  });

  it("refuses terminal status with 409 (AC-5)", async () => {
    const { service } = makeService({
      row: erasureRow({ status: "done" }),
    });
    await expect(
      service.patch("erasure-1", { status: "done" }, "admin-1"),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "erasure_terminal" }),
    });
  });

  it("rejects without anonymizing profile (AC-5)", async () => {
    const { service, db, audit } = makeService();
    const result = await service.patch(
      "erasure-1",
      { status: "rejected", rejectReason: "not needed" },
      "admin-1",
    );
    expect(result).toEqual({ id: "erasure-1", status: "rejected" });
    expect(db.transaction).toHaveBeenCalled();
    expect(audit.write).toHaveBeenCalled();
  });

  it("anonymizes and terminates via port on done (AC-5)", async () => {
    const port = {
      terminateForErasure: vi.fn(async () => undefined),
      findNumberByUserId: vi.fn(async () => "LCC-1"),
    };
    const { service, roles, signIn, files } = makeService({ port });

    // First select: erasure row; second select inside done: profile
    let selects = 0;
    const db = (
      service as unknown as {
        db: { select: ReturnType<typeof vi.fn>; transaction: ReturnType<typeof vi.fn> };
      }
    ).db;
    db.select.mockImplementation(() => {
      selects += 1;
      if (selects === 1) {
        return {
          from: vi.fn(() => ({
            where: vi.fn(() => ({
              limit: vi.fn(async () => [erasureRow()]),
            })),
          })),
        };
      }
      return {
        from: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: vi.fn(async () => [
              {
                userId: "user-1",
                displayName: "Keep",
                avatarFileId: "file-1",
              },
            ]),
          })),
        })),
      };
    });
    const updateSet = vi.fn((patch: Record<string, unknown>) => {
      if (patch.displayName === "Удалённый участник") {
        expect(patch.avatarFileId).toBeNull();
        expect(patch.visibilityFlags).toEqual({ showInCatalog: false });
      }
      return {
        where: vi.fn(() => ({
          returning: vi.fn(async () => [
            { id: "erasure-1", status: "done", userId: "user-1" },
          ]),
        })),
      };
    });
    db.transaction.mockImplementation(
      async (fn: (tx: { update: ReturnType<typeof vi.fn> }) => Promise<unknown>) =>
        fn({
          update: vi.fn(() => ({ set: updateSet })),
        }),
    );

    const result = await service.patch("erasure-1", { status: "done" }, "admin-1");
    expect(result).toEqual({ id: "erasure-1", status: "done" });
    expect(roles.revokeAllOrganizerGrants).toHaveBeenCalled();
    expect(port.terminateForErasure).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-1", actorId: "admin-1" }),
    );
    expect(files.softDelete).toHaveBeenCalledWith("file-1", "admin-1");
    expect(signIn.signOutEverywhere).toHaveBeenCalledWith("user-1");
  });

  it("fails closed when membership erasure port is unbound (AC-5)", async () => {
    const { service } = makeService({ port: null, hasAdminRole: false });
    await expect(
      service.patch("erasure-1", { status: "done" }, "admin-1"),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
  });

  it("creates request dueAt from BR14 days (AC-3)", async () => {
    const settings = {
      getBusinessRule: vi.fn(async () => ({ fulfillWithinDays: 7 })),
    };
    const insertValues = vi.fn(async () => undefined);
    const tx = {
      insert: vi.fn(() => ({ values: insertValues })),
    };
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: vi.fn(async () => []),
          })),
        })),
      })),
      transaction: vi.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    };
    const audit = { write: vi.fn(async () => undefined) };
    const service = new ErasureFulfillService(
      db as never,
      audit as never,
      settings as never,
      { userHasGlobalAdminRole: vi.fn(), revokeAllOrganizerGrants: vi.fn() } as never,
      { softDelete: vi.fn() } as never,
      { signOutEverywhere: vi.fn() } as never,
      { getDisplayNames: vi.fn() } as never,
      undefined,
    );

    const before = Date.now();
    const result = await service.createRequest("user-new");
    const due = new Date(result.dueAt).getTime();
    expect(result.status).toBe("requested");
    expect(due).toBeGreaterThanOrEqual(before + 7 * 24 * 60 * 60 * 1000 - 1000);
    expect(due).toBeLessThanOrEqual(before + 7 * 24 * 60 * 60 * 1000 + 5000);
    expect(settings.getBusinessRule).toHaveBeenCalledWith("BR14");
  });
});
