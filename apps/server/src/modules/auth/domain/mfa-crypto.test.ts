import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, parseMfaEncryptionKey } from "./mfa-crypto.js";

describe("mfa-crypto", () => {
  const key = parseMfaEncryptionKey(Buffer.alloc(32, 7).toString("base64"));

  it("roundtrips a TOTP secret", () => {
    const plain = "JBSWY3DPEHPK3PXP";
    const enc = encryptSecret(plain, key);
    expect(enc).not.toContain(plain);
    expect(decryptSecret(enc, key)).toBe(plain);
  });

  it("rejects a wrong key length", () => {
    expect(() => parseMfaEncryptionKey("dG9vc2hvcnQ=")).toThrow(/32 bytes/);
  });

  it("fails decrypt when ciphertext is tampered", () => {
    const enc = encryptSecret("secret", key);
    const buf = Buffer.from(enc, "base64");
    buf[buf.length - 1] ^= 0xff;
    expect(() => decryptSecret(buf.toString("base64"), key)).toThrow();
  });
});
