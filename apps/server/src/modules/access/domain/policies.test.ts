import { describe, expect, it } from "vitest";
import { evaluatePolicy } from "./policies.js";
import type { EffectivePrincipal } from "./principal.js";

function principal(
  partial: Partial<EffectivePrincipal> & Pick<EffectivePrincipal, "base">,
): EffectivePrincipal {
  return {
    userId: "u1",
    membershipStatus: partial.base === "member" ? "active" : null,
    membershipNumber: partial.base === "member" ? "LCC-0001" : null,
    honorary: partial.base === "member" ? false : null,
    displayName: null,
    applicationStatus: null,
    roles: [],
    ...partial,
  };
}

describe("evaluatePolicy matrix", () => {
  it("allows public.welcome for everyone including anonymous", () => {
    expect(
      evaluatePolicy(principal({ base: "anonymous", userId: null }), "public.welcome"),
    ).toBe(true);
  });

  it("allows invites.activate only for visitor", () => {
    expect(evaluatePolicy(principal({ base: "visitor" }), "invites.activate")).toBe(
      true,
    );
    expect(
      evaluatePolicy(principal({ base: "restricted_visitor" }), "invites.activate"),
    ).toBe(false);
    expect(evaluatePolicy(principal({ base: "member" }), "invites.activate")).toBe(
      false,
    );
  });

  it("allows events.register for active member including suspended denial", () => {
    expect(evaluatePolicy(principal({ base: "member" }), "events.register")).toBe(true);
    expect(
      evaluatePolicy(principal({ base: "restricted_visitor" }), "events.register"),
    ).toBe(false);
  });

  it("allows events.manage for admin only", () => {
    const admin = principal({
      base: "member",
      roles: [{ role: "admin", scopeType: "global", scopeId: null }],
    });
    expect(evaluatePolicy(admin, "events.manage")).toBe(true);
    expect(evaluatePolicy(principal({ base: "member" }), "events.manage")).toBe(false);
  });

  it("allows events.readCalendar for member and denies visitor", () => {
    expect(evaluatePolicy(principal({ base: "member" }), "events.readCalendar")).toBe(
      true,
    );
    expect(evaluatePolicy(principal({ base: "visitor" }), "events.readCalendar")).toBe(
      false,
    );
  });

  it("denies checkin.verify for organizer of another event", () => {
    const org = principal({
      base: "member",
      roles: [{ role: "organizer", scopeType: "event", scopeId: "event-a" }],
    });
    expect(evaluatePolicy(org, "checkin.verify", { eventId: "event-a" })).toBe(true);
    expect(evaluatePolicy(org, "checkin.verify", { eventId: "event-b" })).toBe(false);
  });

  it("allows checkin.verify for admin on any event", () => {
    const admin = principal({
      base: "member",
      roles: [{ role: "admin", scopeType: "global", scopeId: null }],
    });
    expect(evaluatePolicy(admin, "checkin.verify", { eventId: "event-b" })).toBe(true);
  });

  it("allows leads.manage for admin", () => {
    const admin = principal({
      base: "member",
      roles: [{ role: "admin", scopeType: "global", scopeId: null }],
    });
    const member = principal({ base: "member" });
    expect(evaluatePolicy(admin, "leads.manage")).toBe(true);
    expect(evaluatePolicy(member, "leads.manage")).toBe(false);
  });

  it("allows venues.read for member and venues.manage for admin", () => {
    const admin = principal({
      base: "member",
      roles: [{ role: "admin", scopeType: "global", scopeId: null }],
    });
    const member = principal({ base: "member" });
    const visitor = principal({ base: "visitor" });
    expect(evaluatePolicy(member, "venues.read")).toBe(true);
    expect(evaluatePolicy(visitor, "venues.read")).toBe(false);
    expect(evaluatePolicy(admin, "venues.manage")).toBe(true);
    expect(evaluatePolicy(member, "venues.manage")).toBe(false);
  });

  it("allows erasure.fulfill only for superadmin", () => {
    const admin = principal({
      base: "member",
      roles: [{ role: "admin", scopeType: "global", scopeId: null }],
    });
    const superadmin = principal({
      base: "member",
      roles: [{ role: "superadmin", scopeType: "global", scopeId: null }],
    });
    expect(evaluatePolicy(admin, "erasure.fulfill")).toBe(false);
    expect(evaluatePolicy(superadmin, "erasure.fulfill")).toBe(true);
  });

  it("allows audit.read only for superadmin", () => {
    const admin = principal({
      base: "member",
      roles: [{ role: "admin", scopeType: "global", scopeId: null }],
    });
    const superadmin = principal({
      base: "member",
      roles: [{ role: "superadmin", scopeType: "global", scopeId: null }],
    });
    expect(evaluatePolicy(admin, "audit.read")).toBe(false);
    expect(evaluatePolicy(superadmin, "audit.read")).toBe(true);
  });

  it("allows admin.export, settings.write, admin.assignRoles only for superadmin (AC-1..4)", () => {
    const admin = principal({
      base: "member",
      roles: [{ role: "admin", scopeType: "global", scopeId: null }],
    });
    const superadmin = principal({
      base: "member",
      roles: [{ role: "superadmin", scopeType: "global", scopeId: null }],
    });
    for (const policy of [
      "admin.export",
      "settings.write",
      "admin.assignRoles",
    ] as const) {
      expect(evaluatePolicy(admin, policy)).toBe(false);
      expect(evaluatePolicy(superadmin, policy)).toBe(true);
    }
  });

  it("requires ownerUserId match for membership.readOwnCard", () => {
    const member = principal({ base: "member", userId: "u1" });
    expect(
      evaluatePolicy(member, "membership.readOwnCard", { ownerUserId: "u1" }),
    ).toBe(true);
    expect(
      evaluatePolicy(member, "membership.readOwnCard", { ownerUserId: "u2" }),
    ).toBe(false);
  });

  it("allows applications.writeOwn only for candidate owning the application", () => {
    const candidate = principal({ base: "candidate", userId: "u1" });
    expect(
      evaluatePolicy(candidate, "applications.writeOwn", { ownerUserId: "u1" }),
    ).toBe(true);
    expect(
      evaluatePolicy(candidate, "applications.writeOwn", { ownerUserId: "u2" }),
    ).toBe(false);
    expect(
      evaluatePolicy(principal({ base: "member" }), "applications.writeOwn", {
        ownerUserId: "u1",
      }),
    ).toBe(false);
  });

  it("allows notifications.readOwn for signed-in users except anonymous/blocked", () => {
    expect(
      evaluatePolicy(
        principal({ base: "member", userId: "u1" }),
        "notifications.readOwn",
      ),
    ).toBe(true);
    expect(
      evaluatePolicy(
        principal({ base: "candidate", userId: "u1" }),
        "notifications.readOwn",
      ),
    ).toBe(true);
    expect(
      evaluatePolicy(
        principal({ base: "anonymous", userId: null }),
        "notifications.readOwn",
      ),
    ).toBe(false);
    expect(
      evaluatePolicy(
        principal({ base: "blocked", userId: "u1" }),
        "notifications.readOwn",
      ),
    ).toBe(false);
  });

  it("allows tournaments.publish only for admin+", () => {
    const organizer = principal({
      base: "member",
      roles: [{ role: "organizer", scopeType: "event", scopeId: "e1" }],
    });
    const admin = principal({
      base: "member",
      roles: [{ role: "admin", scopeType: "global", scopeId: null }],
    });
    expect(evaluatePolicy(organizer, "tournaments.publish")).toBe(false);
    expect(evaluatePolicy(admin, "tournaments.publish")).toBe(true);
  });

  it("allows profiles.writeOwn only for member owning the profile", () => {
    const member = principal({ base: "member", userId: "u1" });
    expect(evaluatePolicy(member, "profiles.writeOwn", { ownerUserId: "u1" })).toBe(
      true,
    );
    expect(evaluatePolicy(member, "profiles.writeOwn", { ownerUserId: "u2" })).toBe(
      false,
    );
    expect(
      evaluatePolicy(
        principal({ base: "candidate", userId: "u1" }),
        "profiles.writeOwn",
        {
          ownerUserId: "u1",
        },
      ),
    ).toBe(false);
  });

  it("allows files.uploadAvatar for members", () => {
    expect(
      evaluatePolicy(principal({ base: "member", userId: "u1" }), "files.uploadAvatar"),
    ).toBe(true);
    expect(
      evaluatePolicy(
        principal({ base: "visitor", userId: "u1" }),
        "files.uploadAvatar",
      ),
    ).toBe(false);
  });
});
