export type InviteStatus = "active" | "exhausted" | "expired" | "revoked";

export type InviteRowFacts = {
  status: InviteStatus;
  expiresAt: Date;
  maxUses: number;
  usedCount: number;
  revokedAt: Date | null;
};

export type InviteBlockReason =
  "invite_expired" | "invite_revoked" | "invite_exhausted" | null;

/** Effective status for reads (lazy expire). */
export function effectiveInviteStatus(
  row: InviteRowFacts,
  now: Date = new Date(),
): InviteStatus {
  if (row.status === "revoked" || row.revokedAt) return "revoked";
  if (row.status === "exhausted" || row.usedCount >= row.maxUses) {
    return "exhausted";
  }
  if (row.expiresAt.getTime() <= now.getTime()) return "expired";
  if (row.status === "expired") return "expired";
  return "active";
}

export function inviteBlockReason(
  row: InviteRowFacts,
  now: Date = new Date(),
): InviteBlockReason {
  const status = effectiveInviteStatus(row, now);
  if (status === "revoked") return "invite_revoked";
  if (status === "expired") return "invite_expired";
  if (status === "exhausted") return "invite_exhausted";
  return null;
}

export type RedeemDecision =
  | { ok: true; willExhaust: boolean }
  | {
      ok: false;
      code:
        | "invite_expired"
        | "invite_revoked"
        | "invite_exhausted"
        | "invite_already_redeemed";
    };

/**
 * Pure pre-check before the atomic UPDATE. Race on last slot is resolved in SQL.
 */
export function decideRedeem(input: {
  row: InviteRowFacts;
  alreadyRedeemedByUser: boolean;
  now?: Date;
}): RedeemDecision {
  if (input.alreadyRedeemedByUser) {
    return { ok: false, code: "invite_already_redeemed" };
  }
  const blocked = inviteBlockReason(input.row, input.now ?? new Date());
  if (blocked) return { ok: false, code: blocked };
  const nextUsed = input.row.usedCount + 1;
  return { ok: true, willExhaust: nextUsed >= input.row.maxUses };
}
