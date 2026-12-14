import { describe, expect, it } from "vitest";
import { isGlobalAdmin, organizerEventIds } from "./checkin-organizer-events.js";

describe("checkin organizer events (spec 0076)", () => {
  it("detects global admin/superadmin", () => {
    expect(isGlobalAdmin([{ role: "member", scopeType: "global" }])).toBe(false);
    expect(isGlobalAdmin([{ role: "admin", scopeType: "global" }])).toBe(true);
    expect(isGlobalAdmin([{ role: "superadmin", scopeType: "global" }])).toBe(true);
    expect(isGlobalAdmin([{ role: "admin", scopeType: "event", scopeId: "e1" }])).toBe(
      false,
    );
  });

  it("collects unique organizer event scope ids", () => {
    expect(
      organizerEventIds([
        { role: "organizer", scopeType: "event", scopeId: "e1" },
        { role: "organizer", scopeType: "event", scopeId: "e1" },
        { role: "organizer", scopeType: "event", scopeId: "e2" },
        { role: "organizer", scopeType: "global" },
        { role: "member", scopeType: "event", scopeId: "e3" },
      ]),
    ).toEqual(["e1", "e2"]);
  });
});
