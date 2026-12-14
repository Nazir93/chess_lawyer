import { describe, expect, it } from "vitest";
import { auditActionLabel, erasureStatusLabel } from "./audit-labels.js";

describe("erasureStatusLabel (AC-7)", () => {
  it("maps known statuses to Russian copy", () => {
    expect(erasureStatusLabel("requested")).toBe("Ожидает");
    expect(erasureStatusLabel("in_progress")).toBe("В работе");
    expect(erasureStatusLabel("done")).toBe("Исполнен");
    expect(erasureStatusLabel("rejected")).toBe("Отклонён");
  });

  it("returns the raw status when unknown", () => {
    expect(erasureStatusLabel("mystery")).toBe("mystery");
  });
});

describe("auditActionLabel (AC-7)", () => {
  it("returns a human label for CHECKIN", () => {
    const label = auditActionLabel("CHECKIN");
    expect(label).not.toBe("CHECKIN");
    expect(label.length).toBeGreaterThan(0);
  });

  it("labels AUDIT_READ when the journal is filtered (AC-7)", () => {
    expect(auditActionLabel("AUDIT_READ")).toBe("Чтение журнала");
  });
});
