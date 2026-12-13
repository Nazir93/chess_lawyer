import { describe, expect, it } from "vitest";
import { encryptSecret, decryptSecret, parseMfaEncryptionKey } from "./mfa-crypto.js";

describe("mfa-crypto", () => {
  it("accepts base64 and hex 32-byte keys", () => {
    const bytes = Buffer.alloc(32, 7);
    const b64 = parseMfaEncryptionKey(bytes.toString("base64"));
    const hex = parseMfaEncryptionKey(bytes.toString("hex"));
    expect(b64.equals(bytes)).toBe(true);
    expect(hex.equals(bytes)).toBe(true);
  });

  it("round-trips a secret", () => {
    const key = parseMfaEncryptionKey(Buffer.alloc(32, 9).toString("base64"));
    const enc = encryptSecret("JBSWY3DPEHPK3PXP", key);
    expect(decryptSecret(enc, key)).toBe("JBSWY3DPEHPK3PXP");
  });
});
