import { describe, expect, it } from "vitest";
import type { AuthUser } from "../domain/auth-user.js";
import { AdminDashboardPolicy } from "./admin-dashboard.policy.js";

describe("AdminDashboardPolicy", () => {
  const policy = new AdminDashboardPolicy();

  it("allows admin on admin client", () => {
    const user = {
      client: "admin",
      principal: {
        roles: [{ role: "admin", scopeType: "global", scopeId: null }],
      },
    } as AuthUser;
    expect(policy.dashboard(user)).toBe(true);
  });

  it("allows organizer on admin client", () => {
    const user = {
      client: "admin",
      principal: {
        roles: [{ role: "organizer", scopeType: "event", scopeId: "e1" }],
      },
    } as AuthUser;
    expect(policy.dashboard(user)).toBe(true);
  });

  it("rejects miniapp client", () => {
    const user = {
      client: "miniapp",
      principal: {
        roles: [{ role: "admin", scopeType: "global", scopeId: null }],
      },
    } as AuthUser;
    expect(policy.dashboard(user)).toBe(false);
  });
});
