import { describe, expect, it } from "vitest";
import { resolvePrincipal, type UserFacts } from "./principal.js";

const cooldown = { reapplyCooldownDays: 90 };

function user(partial: Partial<UserFacts> & Pick<UserFacts, "userId">): UserFacts {
  return {
    status: "active",
    erasedAt: null,
    membership: null,
    application: null,
    displayName: null,
    roles: [],
    ...partial,
  };
}

describe("resolvePrincipal", () => {
  it("returns anonymous when there is no user", () => {
    expect(resolvePrincipal(null, cooldown).base).toBe("anonymous");
  });

  it("returns blocked when erased_at is set", () => {
    const p = resolvePrincipal(
      user({ userId: "u1", erasedAt: new Date("2026-01-01") }),
      cooldown,
    );
    expect(p.base).toBe("blocked");
    expect(p.roles).toEqual([]);
  });

  it("returns blocked when user status is blocked", () => {
    expect(
      resolvePrincipal(user({ userId: "u1", status: "blocked" }), cooldown).base,
    ).toBe("blocked");
  });

  it("returns restricted_visitor for suspended membership but keeps staff roles only", () => {
    const p = resolvePrincipal(
      user({
        userId: "u1",
        membership: { status: "suspended", number: "LCC-0001", honorary: false },
        roles: [
          { role: "admin", scopeType: "global", scopeId: null },
          { role: "organizer", scopeType: "event", scopeId: "e1" },
        ],
      }),
      cooldown,
    );
    expect(p.base).toBe("restricted_visitor");
    expect(p.membershipStatus).toBe("suspended");
    expect(p.roles).toEqual([{ role: "admin", scopeType: "global", scopeId: null }]);
  });

  it("does not attach organizer grants without active membership", () => {
    const p = resolvePrincipal(
      user({
        userId: "u1",
        roles: [{ role: "organizer", scopeType: "event", scopeId: "e1" }],
      }),
      cooldown,
    );
    expect(p.base).toBe("visitor");
    expect(p.roles).toEqual([]);
  });

  it("returns restricted_visitor for terminated membership", () => {
    expect(
      resolvePrincipal(
        user({
          userId: "u1",
          membership: { status: "terminated", number: "LCC-0002", honorary: false },
        }),
        cooldown,
      ).base,
    ).toBe("restricted_visitor");
  });

  it("returns member with roles when membership is active", () => {
    const roles = [
      { role: "organizer" as const, scopeType: "event" as const, scopeId: "e1" },
    ];
    const p = resolvePrincipal(
      user({
        userId: "u1",
        membership: { status: "active", number: "LCC-0003", honorary: false },
        roles,
      }),
      cooldown,
    );
    expect(p.base).toBe("member");
    expect(p.membershipNumber).toBe("LCC-0003");
    expect(p.roles).toEqual(roles);
  });

  it("returns candidate for in-flight application", () => {
    expect(
      resolvePrincipal(
        user({
          userId: "u1",
          application: { status: "submitted", decidedAt: null },
        }),
        cooldown,
      ).base,
    ).toBe("candidate");
  });

  it("returns candidate for approved application without membership (0009)", () => {
    expect(
      resolvePrincipal(
        user({
          userId: "u1",
          application: {
            status: "approved",
            decidedAt: new Date("2026-11-20T00:00:00Z"),
          },
        }),
        cooldown,
      ).base,
    ).toBe("candidate");
  });

  it("returns restricted_visitor during Q02 rejection cooldown", () => {
    const decidedAt = new Date("2026-11-01T00:00:00Z");
    const now = new Date("2026-11-15T00:00:00Z");
    expect(
      resolvePrincipal(
        user({
          userId: "u1",
          application: { status: "rejected", decidedAt },
        }),
        { ...cooldown, now },
      ).base,
    ).toBe("restricted_visitor");
  });

  it("returns visitor after Q02 cooldown elapsed", () => {
    const decidedAt = new Date("2026-01-01T00:00:00Z");
    const now = new Date("2026-11-15T00:00:00Z");
    expect(
      resolvePrincipal(
        user({
          userId: "u1",
          application: { status: "rejected", decidedAt },
        }),
        { ...cooldown, now },
      ).base,
    ).toBe("visitor");
  });

  it("returns visitor with no membership and no application", () => {
    expect(resolvePrincipal(user({ userId: "u1" }), cooldown).base).toBe("visitor");
  });

  it("keeps global admin roles without active membership", () => {
    const p = resolvePrincipal(
      user({
        userId: "u1",
        roles: [{ role: "superadmin", scopeType: "global", scopeId: null }],
      }),
      cooldown,
    );
    expect(p.base).toBe("visitor");
    expect(p.roles).toEqual([
      { role: "superadmin", scopeType: "global", scopeId: null },
    ]);
  });

  it("does not apply cooldown to withdrawn applications", () => {
    expect(
      resolvePrincipal(
        user({
          userId: "u1",
          application: {
            status: "withdrawn",
            decidedAt: new Date("2026-11-20T00:00:00Z"),
          },
        }),
        { ...cooldown, now: new Date("2026-11-21T00:00:00Z") },
      ).base,
    ).toBe("visitor");
  });
});
