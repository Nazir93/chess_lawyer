import { describe, expect, it } from "vitest";
import {
  buildOtpauthUrl,
  createTotpSecret,
  generateTotpCode,
  verifyTotpCode,
} from "./totp.js";

describe("totp", () => {
  it("generates a secret and verifies a live code", async () => {
    const secret = createTotpSecret();
    expect(secret.length).toBeGreaterThan(10);
    const code = await generateTotpCode(secret);
    expect(code).toMatch(/^\d{6}$/);
    expect(await verifyTotpCode(secret, code)).toBe(true);
    expect(await verifyTotpCode(secret, "000000")).toBe(false);
  });

  it("builds an otpauth URL", () => {
    const url = buildOtpauthUrl("JBSWY3DPEHPK3PXP", "admin@club");
    expect(url.startsWith("otpauth://totp/")).toBe(true);
    expect(url).toContain("Lawyer%20Chess%20Club%20Admin");
  });
});
