import { describe, expect, it } from "vitest";
import { formatDateTime, formatDelta, formatDuration, ru, t } from "./index.js";

describe("i18n t + formatters", () => {
  it("resolves nested keys", () => {
    expect(t("nav.home")).toBe("Главная");
    expect(t("brand.name")).toContain("Lawyer");
  });

  it("exposes admin dashboard strings (spec 0028)", () => {
    expect(t("admin.navDashboard")).toBe("Дашборд");
    expect(t("admin.dashboardTitle")).toBe("Дашборд");
    expect(t("admin.dashboardUnavailable")).toMatch(/недоступна/i);
  });

  it("applies Russian plurals for seats exactly", () => {
    expect(t("plurals.seats", { count: 1 })).toBe("1 место");
    expect(t("plurals.seats", { count: 2 })).toBe("2 места");
    expect(t("plurals.seats", { count: 5 })).toBe("5 мест");
    expect(t("plurals.seats", { count: 21 })).toBe("21 место");
    expect(t("plurals.seats", { count: 22 })).toBe("22 места");
    expect(t("plurals.seats", { count: 25 })).toBe("25 мест");
  });

  it("applies Russian plurals for medals (S13)", () => {
    expect(t("plurals.medals", { count: 1 })).toBe("1 медаль");
    expect(t("plurals.medals", { count: 2 })).toBe("2 медали");
    expect(t("plurals.medals", { count: 5 })).toBe("5 медалей");
    expect(t("plurals.medals", { count: 21 })).toBe("21 медаль");
  });

  it("formats delta with sign except zero", () => {
    expect(formatDelta(12)).toMatch(/\+ ?12/);
    expect(formatDelta(-4)).toMatch(/[−-] ?4/);
    expect(formatDelta(0)).toBe("0");
  });

  it("does not call club LCC rating official FIDE/FSHR", () => {
    const blob = JSON.stringify(ru);
    expect(blob).not.toMatch(/официальн\w*\s+рейтинг\s+ФШР/i);
    expect(blob).not.toMatch(/официальн\w*\s+FIDE/i);
    expect(blob).not.toMatch(/официальный ФШР\/FIDE/i);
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
