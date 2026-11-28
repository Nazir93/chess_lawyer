import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuditActions } from "../../audit/index.js";
import { MembersExportService } from "./members-export.service.js";

describe("MembersExportService", () => {
  const membership = { listAllForExport: vi.fn() };
  const profiles = { getDisplayNames: vi.fn() };
  const events = { countAttendedByMemberIds: vi.fn() };
  const rating = { listCurrentByMemberIds: vi.fn() };
  const audit = { write: vi.fn() };
  let service: MembersExportService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new MembersExportService(
      membership as never,
      profiles as never,
      events as never,
      rating as never,
      audit as never,
    );
  });

  it("builds header-only CSV with BOM and audits zero rows (AC-4)", async () => {
    membership.listAllForExport.mockResolvedValue([]);
    profiles.getDisplayNames.mockResolvedValue(new Map());
    events.countAttendedByMemberIds.mockResolvedValue(new Map());
    rating.listCurrentByMemberIds.mockResolvedValue(new Map());

    const { csv, rowCount } = await service.buildCsv("actor-1");

    expect(rowCount).toBe(0);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv.replace(/^\uFEFF/, "").split("\n")[0]).toBe(
      "membershipNumber,displayName,status,joinedAt,statusChangedAt,eventsAttendedCount,lccRating",
    );
    expect(audit.write).toHaveBeenCalledWith({
      actorId: "actor-1",
      action: AuditActions.MEMBER_EXPORT,
      entityType: "members_export",
      entityId: "batch",
      metadata: { rowCount: 0 },
    });
  });

  it("orders Q20 columns and prefixes formula injection (AC-4)", async () => {
    const changed = new Date("2026-01-15T12:00:00.000Z");
    membership.listAllForExport.mockResolvedValue([
      {
        id: "m1",
        userId: "u1",
        number: "=1+1",
        status: "active",
        startDate: "2025-06-01",
        statusChangedAt: changed,
      },
    ]);
    profiles.getDisplayNames.mockResolvedValue(new Map([["u1", "Name, Jr"]]));
    events.countAttendedByMemberIds.mockResolvedValue(new Map([["m1", 2]]));
    rating.listCurrentByMemberIds.mockResolvedValue(new Map([["m1", 1200]]));

    const { csv, rowCount } = await service.buildCsv("actor-1");

    expect(rowCount).toBe(1);
    const line = csv
      .replace(/^\uFEFF/, "")
      .trim()
      .split("\n")[1]!;
    expect(line).toBe(
      `'=1+1,"Name, Jr",active,2025-06-01,${changed.toISOString()},2,1200`,
    );
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        action: AuditActions.MEMBER_EXPORT,
        metadata: { rowCount: 1 },
      }),
    );
  });

  it("leaves lccRating empty when no rating row (AC-4)", async () => {
    membership.listAllForExport.mockResolvedValue([
      {
        id: "m2",
        userId: "u2",
        number: "LCC-0001",
        status: "active",
        startDate: "2024-01-01",
        statusChangedAt: new Date("2024-01-01T00:00:00.000Z"),
      },
    ]);
    profiles.getDisplayNames.mockResolvedValue(new Map());
    events.countAttendedByMemberIds.mockResolvedValue(new Map());
    rating.listCurrentByMemberIds.mockResolvedValue(new Map());

    const { csv } = await service.buildCsv("actor-1");
    const line = csv
      .replace(/^\uFEFF/, "")
      .trim()
      .split("\n")[1]!;
    expect(line.endsWith(",")).toBe(true);
  });
});
