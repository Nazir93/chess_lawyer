import { describe, expect, it } from "vitest";
import {
  decideRedeem,
  effectiveInviteStatus,
  inviteBlockReason,
  type InviteRowFacts,
} from "./invite-status.js";

function row(partial: Partial<InviteRowFacts> = {}): InviteRowFacts {
  return {
    status: "active",
    expiresAt: new Date("2099-01-01T00:00:00Z"),
    maxUses: 1,
    usedCount: 0,
    revokedAt: null,
    ...partial,
  };
}

describe("invite-status", () => {
  const now = new Date("2026-11-26T12:00:00Z");

  // covers: AC-4
  it("marks expired by clock even if status still active", () => {
    const expired = row({ expiresAt: new Date("2026-11-01T00:00:00Z") });
    expect(effectiveInviteStatus(expired, now)).toBe("expired");
    expect(inviteBlockReason(expired, now)).toBe("invite_expired");
  });

  // covers: AC-4
  it("marks exhausted by usedCount", () => {
    const exhausted = row({ usedCount: 1, maxUses: 1 });
    expect(effectiveInviteStatus(exhausted, now)).toBe("exhausted");
  });

  // covers: AC-5
  it("allows redeem then willExhaust on last slot", () => {
    expect(
      decideRedeem({
        row: row({ maxUses: 2, usedCount: 1 }),
        alreadyRedeemedByUser: false,
        now,
      }),
    ).toEqual({ ok: true, willExhaust: true });
  });

  // covers: AC-4
  it("blocks already redeemed and revoked", () => {
    expect(
      decideRedeem({
        row: row(),
        alreadyRedeemedByUser: true,
        now,
      }),
    ).toEqual({ ok: false, code: "invite_already_redeemed" });
    expect(
      decideRedeem({
        row: row({ status: "revoked", revokedAt: now }),
        alreadyRedeemedByUser: false,
        now,
      }),
    ).toEqual({ ok: false, code: "invite_revoked" });
  });
});
