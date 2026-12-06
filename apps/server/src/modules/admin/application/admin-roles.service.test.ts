import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuditActions } from "../../audit/index.js";
import { AdminRolesService } from "./admin-roles.service.js";

describe("AdminRolesService", () => {
  const existingGrant = {
    id: "role-1",
    userId: "user-1",
    role: "admin" as const,
    grantedAt: new Date("2026-11-01T00:00:00.000Z"),
    grantedBy: "sa-1",
  };

  const roles = {
    listGlobalAdmins: vi.fn(),
    insertGlobalAdminInTx: vi.fn(),
    deleteGlobalAdminInTx: vi.fn(),
  };
  const audit = { write: vi.fn(async () => undefined) };
  const sessions = { revokeAll: vi.fn(async () => undefined) };
  const db = {
    transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn({})),
  };
  let service: AdminRolesService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AdminRolesService(
      roles as never,
      audit as never,
      sessions as never,
      db as never,
    );
  });

  it("returns existing grant without ROLE_ASSIGN audit (AC-2 idempotent)", async () => {
    roles.insertGlobalAdminInTx.mockResolvedValue({
      created: false,
      record: existingGrant,
    });
    const result = await service.assign({
      userId: "user-1",
      role: "admin",
      grantedBy: "sa-1",
    });
    expect(result).toEqual({ created: false, record: existingGrant });
    expect(roles.insertGlobalAdminInTx).toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });

  it("writes ROLE_ASSIGN in the same txn when created (AC-2)", async () => {
    const record = {
      id: "role-new",
      userId: "user-2",
      role: "admin" as const,
      grantedAt: new Date("2026-11-28T00:00:00.000Z"),
      grantedBy: "sa-1",
    };
    roles.insertGlobalAdminInTx.mockResolvedValue({ created: true, record });

    const result = await service.assign({
      userId: "user-2",
      role: "admin",
      grantedBy: "sa-1",
    });

    expect(result.created).toBe(true);
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        action: AuditActions.ROLE_ASSIGN,
        entityId: "role-new",
        metadata: expect.objectContaining({
          userId: "user-2",
          role: "admin",
          scope: "global",
        }),
      }),
      expect.anything(),
    );
  });

  it("revokes sessions after deleting a global admin grant (AC-2)", async () => {
    roles.deleteGlobalAdminInTx.mockResolvedValue({
      id: "role-1",
      userId: "user-1",
      role: "admin",
    });

    const deleted = await service.revoke("role-1", "sa-1");
    expect(deleted.userId).toBe("user-1");
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: AuditActions.ROLE_REVOKE }),
      expect.anything(),
    );
    expect(sessions.revokeAll).toHaveBeenCalledWith("user-1");
  });
});
