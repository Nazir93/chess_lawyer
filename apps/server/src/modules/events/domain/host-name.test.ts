import { describe, expect, it } from "vitest";
import { pickHostName } from "./host-name.js";

describe("pickHostName (spec 0043 AC-5)", () => {
  it("returns null when empty", () => {
    expect(pickHostName([])).toBeNull();
  });

  it("picks earliest grantedAt", () => {
    expect(
      pickHostName([
        {
          displayName: "Второй",
          grantedAt: "2026-02-01T00:00:00.000Z",
          id: "b",
        },
        {
          displayName: "Первый",
          grantedAt: "2026-01-01T00:00:00.000Z",
          id: "a",
        },
      ]),
    ).toBe("Первый");
  });

  it("skips blank displayName", () => {
    expect(
      pickHostName([
        { displayName: "  ", grantedAt: "2026-01-01T00:00:00.000Z", id: "a" },
        {
          displayName: "Ольга",
          grantedAt: "2026-01-02T00:00:00.000Z",
          id: "b",
        },
      ]),
    ).toBe("Ольга");
  });

  it("tie-breaks equal grantedAt by id", () => {
    expect(
      pickHostName([
        {
          displayName: "Бета",
          grantedAt: "2026-01-01T00:00:00.000Z",
          id: "b",
        },
        {
          displayName: "Альфа",
          grantedAt: "2026-01-01T00:00:00.000Z",
          id: "a",
        },
      ]),
    ).toBe("Альфа");
  });
});
