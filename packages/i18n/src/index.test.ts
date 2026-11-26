import { describe, expect, it } from "vitest";
import { formatDateTime, formatDelta, formatDuration, t } from "./index.js";

describe("i18n t + formatters", () => {
  it("resolves nested keys", () => {
    expect(t("nav.home")).toBe("Главная");
    expect(t("brand.name")).toContain("Lawyer");
  });

  it("applies Russian plurals for seats exactly", () => {
    expect(t("plurals.seats", { count: 1 })).toBe("1 место");
    expect(t("plurals.seats", { count: 2 })).toBe("2 места");
    expect(t("plurals.seats", { count: 5 })).toBe("5 мест");
    expect(t("plurals.seats", { count: 21 })).toBe("21 место");
    expect(t("plurals.seats", { count: 22 })).toBe("22 места");
    expect(t("plurals.seats", { count: 25 })).toBe("25 мест");
  });

  it("formats delta with sign except zero", () => {
    expect(formatDelta(12)).toMatch(/\+ ?12/);
    expect(formatDelta(-4)).toMatch(/[−-] ?4/);
    expect(formatDelta(0)).toBe("0");
  });

  it("formats duration as mm:ss and guards NaN", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(65_000)).toBe("01:05");
    expect(formatDuration(Number.NaN)).toBe("00:00");
  });

  it("formats datetime in Europe/Moscow", () => {
    const out = formatDateTime("2026-12-12T16:00:00.000Z", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    expect(out).toMatch(/19:00/);
  });
});
