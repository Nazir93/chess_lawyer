import { NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuditActions } from "../../audit/index.js";
import { SettingsService } from "./settings.service.js";

describe("SettingsService.patch (AC-3)", () => {
  const audit = { write: vi.fn(async () => undefined) };
  let selectLimit: ReturnType<typeof vi.fn>;
  let updateReturning: ReturnType<typeof vi.fn>;
  let db: {
    select: ReturnType<typeof vi.fn>;
    transaction: ReturnType<typeof vi.fn>;
  };
  let service: SettingsService;

  beforeEach(() => {
    vi.clearAllMocks();
    selectLimit = vi.fn();
    updateReturning = vi.fn();
    const tx = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: selectLimit,
          })),
        })),
      })),
      update: vi.fn(() => ({
        set: vi.fn(() => ({
          where: vi.fn(() => ({
            returning: updateReturning,
          })),
        })),
      })),
    };
    db = {
      select: vi.fn(),
      transaction: vi.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    };
    service = new SettingsService(db as never, audit as never);
  });

  it("returns 404 for unknown code including prototype keys", async () => {
    await expect(
      service.patch("toString", { fulfillWithinDays: 1 }, "actor"),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.patch("BR99", { fulfillWithinDays: 1 }, "actor"),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("returns 422 for invalid BR14 value", async () => {
    await expect(
      service.patch("BR14", { fulfillWithinDays: -1 }, "actor"),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it("writes SETTINGS_UPDATE with old and new values", async () => {
    const now = new Date("2026-11-28T12:00:00.000Z");
    selectLimit.mockResolvedValue([
      {
        code: "BR14",
        value: { fulfillWithinDays: 30 },
        updatedAt: now,
        updatedBy: null,
      },
    ]);
    updateReturning.mockResolvedValue([
      {
        code: "BR14",
        value: { fulfillWithinDays: 31 },
        updatedAt: now,
        updatedBy: "actor",
      },
    ]);

    const result = await service.patch("BR14", { fulfillWithinDays: 31 }, "actor");

    expect(result.code).toBe("BR14");
    expect(result.value).toEqual({ fulfillWithinDays: 31 });
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        action: AuditActions.SETTINGS_UPDATE,
        entityId: "BR14",
        metadata: {
          code: "BR14",
          oldValue: { fulfillWithinDays: 30 },
          newValue: { fulfillWithinDays: 31 },
        },
      }),
      expect.anything(),
    );
  });
});
