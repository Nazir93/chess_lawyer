import { describe, expect, it } from "vitest";
import {
  auditActionLabel,
  auditEntityLabel,
  erasureStatusLabel,
} from "./audit-labels.js";

describe("auditEntityLabel (0079 AC-2)", () => {
  it("maps known entity types to Russian", () => {
    expect(auditEntityLabel("registrations")).toBe("Записи");
    expect(auditEntityLabel("auth_sessions")).toBe("Сессии входа");
    expect(auditEntityLabel("events")).toBe("Мероприятия");
  });

  it("falls back to the raw type", () => {
    expect(auditEntityLabel("mystery_table")).toBe("mystery_table");
  });
});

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

  it("labels REGISTRATION_CANCEL and ADMIN_MFA_FAIL in Russian", () => {
    expect(auditActionLabel("REGISTRATION_CANCEL")).toBe("Отмена записи");
    expect(auditActionLabel("ADMIN_MFA_FAIL")).toBe("Неудачная проверка 2FA");
  });
});
