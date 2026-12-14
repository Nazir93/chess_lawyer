import type { EventParticipant } from "@lcc/contracts";

export type CheckinContactInfo = { telegram: string | null };

export function csvCell(value: string): string {
  const guarded = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${guarded.replaceAll('"', '""')}"`;
}

export function toCheckinCsv(
  rows: EventParticipant[],
  contacts: Record<string, CheckinContactInfo>,
): string {
  const header = [
    "membershipNumber",
    "displayName",
    "telegram",
    "status",
    "waitlistPosition",
    "checkedInAt",
  ];
  const lines = [
    header.join(","),
    ...rows.map((p) =>
      [
        p.membershipNumber,
        p.displayName,
        contacts[p.memberId]?.telegram?.replace(/^@/, "") ?? "",
        p.status,
        p.waitlistPosition?.toString() ?? "",
        p.checkedInAt ?? "",
      ]
        .map(csvCell)
        .join(","),
    ),
  ];
  return lines.join("\n");
}
