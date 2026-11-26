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
});
