export type CheckinFrom =
  | "registered"
  | "attended"
  | "waitlisted"
  | "offered"
  | "cancelled"
  | "no_show"
  | "offer_expired";

export function canCheckIn(
  status: CheckinFrom,
): { ok: true } | { ok: false; code: string } {
  if (status === "attended") return { ok: true };
  if (status === "registered") return { ok: true };
  return { ok: false, code: "checkin_not_registered" };
}

/** Statuses flipped to no_show when event completes. */
export function isNoShowCandidate(status: string): boolean {
  return status === "registered";
}
