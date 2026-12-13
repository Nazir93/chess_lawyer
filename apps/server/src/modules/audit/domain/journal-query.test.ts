import { describe, expect, it } from "vitest";
import { excludeDefaultAuditRead } from "./journal-query.js";

describe("excludeDefaultAuditRead", () => {
  it("hides AUDIT_READ when the action filter is empty (AC-7)", () => {
    expect(excludeDefaultAuditRead()).toBe(true);
    expect(excludeDefaultAuditRead("")).toBe(true);
  });

  it("keeps AUDIT_READ when the action filter is set", () => {
    expect(excludeDefaultAuditRead("AUDIT_READ")).toBe(false);
    expect(excludeDefaultAuditRead("CHECKIN")).toBe(false);
  });
});
