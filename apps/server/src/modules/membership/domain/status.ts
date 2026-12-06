export type MembershipStatus = "active" | "suspended" | "terminated";

export type MembershipStatusAction = "suspend" | "terminate" | "restore";

const ALLOWED: Record<MembershipStatusAction, ReadonlySet<MembershipStatus>> = {
  suspend: new Set(["active"]),
  terminate: new Set(["active", "suspended"]),
  restore: new Set(["suspended"]),
};

export function assertMembershipTransition(
  from: MembershipStatus,
  action: MembershipStatusAction,
):
  | { ok: true; to: MembershipStatus }
  | { ok: false; code: "membership_invalid_transition" } {
  if (!ALLOWED[action].has(from)) {
    return { ok: false, code: "membership_invalid_transition" };
  }
  if (action === "suspend") return { ok: true, to: "suspended" };
  if (action === "terminate") return { ok: true, to: "terminated" };
  return { ok: true, to: "active" };
}
