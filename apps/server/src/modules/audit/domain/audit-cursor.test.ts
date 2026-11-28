import { describe, expect, it } from "vitest";
import { decodeAuditCursor, encodeAuditCursor } from "./audit-cursor.js";

describe("audit cursor (AC-1)", () => {
  it("round-trips createdAt and id", () => {
    const at = new Date("2026-11-28T12:00:00.000Z");
    const id = "01a22305-7a33-717d-af0f-4f6b01b2e2bf";
    const encoded = encodeAuditCursor(at, id);
    expect(decodeAuditCursor(encoded)).toEqual({ createdAt: at, id });
  });

  it("rejects missing separator, bad date, and non-uuid id", () => {
    expect(decodeAuditCursor("not-a-cursor")).toBeNull();
    expect(
      decodeAuditCursor("not-a-date|01a22305-7a33-717d-af0f-4f6b01b2e2bf"),
    ).toBeNull();
    expect(decodeAuditCursor("2026-11-28T12:00:00.000Z|not-a-uuid")).toBeNull();
  });

  it("keeps order key when two rows share the same createdAt (ties)", () => {
    const at = new Date("2026-11-28T12:00:00.000Z");
    const a = encodeAuditCursor(at, "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    const b = encodeAuditCursor(at, "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb");
    expect(a).not.toBe(b);
    expect(decodeAuditCursor(a)?.id).toBe("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    expect(decodeAuditCursor(b)?.id).toBe("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb");
  });
});
