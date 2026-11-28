import { describe, expect, it } from "vitest";
import { assertMembershipTransition } from "./status.js";

describe("membership status transitions", () => {
  it("allows suspend restore terminate paths", () => {
    expect(assertMembershipTransition("active", "suspend")).toEqual({
      ok: true,
      to: "suspended",
    });
    expect(assertMembershipTransition("suspended", "restore")).toEqual({
      ok: true,
      to: "active",
    });
    expect(assertMembershipTransition("active", "terminate")).toEqual({
      ok: true,
      to: "terminated",
    });
    expect(assertMembershipTransition("suspended", "terminate")).toEqual({
      ok: true,
      to: "terminated",
    });
  });

  it("rejects illegal transitions", () => {
    expect(assertMembershipTransition("suspended", "suspend").ok).toBe(false);
    expect(assertMembershipTransition("terminated", "restore").ok).toBe(false);
    expect(assertMembershipTransition("active", "restore").ok).toBe(false);
    expect(assertMembershipTransition("terminated", "terminate").ok).toBe(false);
  });
});
