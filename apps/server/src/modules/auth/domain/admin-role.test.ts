import { describe, expect, it } from "vitest";
import type { EffectivePrincipal } from "../../access/index.js";
import { principalCanAccessAdminClient, principalIsAdmin } from "./admin-role.js";

function principal(roles: EffectivePrincipal["roles"]): EffectivePrincipal {
  return {
    userId: "u1",
    base: "member",
    membershipStatus: "active",
    membershipNumber: "LCC-0001",
    honorary: false,
    displayName: "Test",
    applicationStatus: null,
    roles,
  };
}

describe("admin-role", () => {
  it("admits organizer to admin client", () => {
    const p = principal([
      {
        role: "organizer",
        scopeType: "event",
        scopeId: "e1",
      },
    ]);
    expect(principalIsAdmin(p)).toBe(false);
    expect(principalCanAccessAdminClient(p)).toBe(true);
  });

  it("rejects member without organizer/admin", () => {
    expect(principalCanAccessAdminClient(principal([]))).toBe(false);
  });
});
