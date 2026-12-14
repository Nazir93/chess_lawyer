import { describe, expect, it } from "vitest";
import { clampNavSection, parseLocationHashFromString } from "./admin-location.js";

describe("parseLocationHashFromString", () => {
  it("parses members dossier deep link", () => {
    expect(
      parseLocationHashFromString("#/members/9ce4fd74-c3e6-496f-8275-61950a97e1cd"),
    ).toEqual({
      section: "members",
      focusId: "9ce4fd74-c3e6-496f-8275-61950a97e1cd",
    });
  });

  it("parses audit erasure tab", () => {
    expect(parseLocationHashFromString("#/audit/erasure")).toEqual({
      section: "audit",
      auditTab: "erasure",
    });
  });

  it("parses event focus for check-in shell", () => {
    expect(
      parseLocationHashFromString("#/events/9ce4fd74-c3e6-496f-8275-61950a97e1cd"),
    ).toEqual({
      section: "events",
      focusId: "9ce4fd74-c3e6-496f-8275-61950a97e1cd",
    });
  });

  it("ignores a non UUID focus id (AC-7)", () => {
    expect(parseLocationHashFromString("#/events/not-a-uuid")).toEqual({
      section: "events",
    });
  });

  it("clamps a forbidden section to dashboard (AC-7)", () => {
    const organizer = new Set(["dashboard", "events", "results"]);
    expect(clampNavSection("members", organizer)).toBe("dashboard");
    expect(clampNavSection("events", organizer)).toBe("events");
  });

  it("falls back to dashboard for empty or unknown hash (AC-7)", () => {
    expect(parseLocationHashFromString("")).toEqual({ section: "dashboard" });
    expect(parseLocationHashFromString("#/not-a-section")).toEqual({
      section: "dashboard",
    });
  });
});
