import { describe, expect, it } from "vitest";
import { normalizedLanguage } from "./language.js";

describe("normalizedLanguage (spec 0047 AC-6)", () => {
  it("keeps en", () => {
    expect(normalizedLanguage("en")).toBe("en");
  });

  it("defaults everything else to ru", () => {
    expect(normalizedLanguage("ru")).toBe("ru");
    expect(normalizedLanguage(undefined)).toBe("ru");
    expect(normalizedLanguage(null)).toBe("ru");
    expect(normalizedLanguage("fr")).toBe("ru");
    expect(normalizedLanguage("")).toBe("ru");
  });
});
