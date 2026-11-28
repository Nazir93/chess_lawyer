import { describe, expect, it } from "vitest";
import { initials } from "./initials.js";

describe("initials", () => {
  it("builds two letter initials", () => {
    expect(initials("Анна Викторова")).toBe("АВ");
  });

  it("handles single token and empty", () => {
    expect(initials("Игорь")).toBe("ИГ");
    expect(initials("   ")).toBe("?");
  });
});
