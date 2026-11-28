import { describe, expect, it } from "vitest";
import type { AuthUser } from "../domain/auth-user.js";
import { AdminClientPolicy } from "./admin-client.policy.js";

describe("AdminClientPolicy", () => {
  const policy = new AdminClientPolicy();

  it("adminSession admits organizer; adminSurface does not", () => {
    const user = {
      client: "admin",
      principal: {
        roles: [{ role: "organizer", scopeType: "event", scopeId: "e1" }],
      },
    } as AuthUser;
    expect(policy.adminSession(user)).toBe(true);
    expect(policy.adminSurface(user)).toBe(false);
  });

  it("adminSurface admits global admin", () => {
    const user = {
      client: "admin",
      principal: {
        roles: [{ role: "admin", scopeType: "global", scopeId: null }],
      },
    } as AuthUser;
    expect(policy.adminSurface(user)).toBe(true);
    expect(policy.adminSession(user)).toBe(true);
  });
});
