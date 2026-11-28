import { describe, expect, it } from "vitest";
import { isPwaStandalone, isPushSupported } from "./push.js";

describe("pwa push helpers", () => {
  it("reports support from browser APIs", () => {
    expect(typeof isPushSupported()).toBe("boolean");
    expect(typeof isPwaStandalone()).toBe("boolean");
  });
});
