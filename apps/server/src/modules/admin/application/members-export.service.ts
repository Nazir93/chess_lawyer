import { Injectable } from "@nestjs/common";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { EventsService } from "../../events/index.js";
import { MembershipService } from "../../membership/index.js";
import { ProfileSeedService } from "../../profiles/index.js";
import { RatingService } from "../../rating/index.js";

function csvCell(value: string): string {
  let v = value;
  if (/^[=+\-@]/.test(v)) v = `'${v}`;
  if (/[",\n\r]/.test(v)) {
    return `"${v.replace(/"/g, '""')}"`;
  }
  return v;
}

@Injectable()
export class MembersExportService {
  constructor(
    private readonly membership: MembershipService,
    private readonly profiles: ProfileSeedService,
    private readonly events: EventsService,
    private readonly rating: RatingService,
    private readonly audit: AuditWriter,
  ) {}

  async buildCsv(actorId: string): Promise<{ csv: string; rowCount: number }> {
    const rows = await this.membership.listAllForExport();
    const userIds = rows.map((r) => r.userId);
    const memberIds = rows.map((r) => r.id);
    const [names, attended, ratings] = await Promise.all([
      this.profiles.getDisplayNames(userIds),
      this.events.countAttendedByMemberIds(memberIds),
      this.rating.listCurrentByMemberIds(memberIds),
    ]);

    const header = [
      "membershipNumber",
      "displayName",
      "status",
      "joinedAt",
      "statusChangedAt",
      "eventsAttendedCount",
      "lccRating",
    ].join(",");

    const lines = rows.map((r) => {
      const rating = ratings.get(r.id);
      return [
        csvCell(r.number),
        csvCell(names.get(r.userId) ?? ""),
        csvCell(r.status),
        csvCell(r.startDate),
        csvCell(r.statusChangedAt.toISOString()),
        csvCell(String(attended.get(r.id) ?? 0)),
        csvCell(rating === undefined ? "" : String(rating)),
      ].join(",");
    });

    const csv = `\uFEFF${[header, ...lines].join("\n")}\n`;
    await this.audit.write({
      actorId,
      action: AuditActions.MEMBER_EXPORT,
      entityType: "members_export",
      entityId: "batch",
      metadata: { rowCount: rows.length },
    });
    return { csv, rowCount: rows.length };
  }
}
