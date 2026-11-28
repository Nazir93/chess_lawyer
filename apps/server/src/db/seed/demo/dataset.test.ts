import { describe, expect, it } from "vitest";
import {
  DEMO_NAME_ALLOWLIST,
  DEMO_PEOPLE,
  DEMO_TELEGRAM_ID_END,
  DEMO_TELEGRAM_ID_START,
} from "./dataset.js";

describe("demo dataset", () => {
  it("uses reserved telegram id range and 12 people", () => {
    expect(DEMO_PEOPLE).toHaveLength(12);
    const ids = DEMO_PEOPLE.map((p) => p.telegramId);
    expect(Math.min(...ids)).toBe(DEMO_TELEGRAM_ID_START);
    expect(Math.max(...ids)).toBe(DEMO_TELEGRAM_ID_END);
    expect(new Set(ids).size).toBe(12);
  });

  it("exposes allowlist matching display names", () => {
    expect(DEMO_NAME_ALLOWLIST).toEqual(DEMO_PEOPLE.map((p) => p.displayName));
  });
});
