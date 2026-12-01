import type { EventStatus } from "@lcc/contracts";

/** Spec 0045 AC-4: badge on upcoming when status is not plain open published. */
export function showUpcomingStatusBadge(status: EventStatus | string): boolean {
  return status === "registration_closed" || status === "cancelled";
}
