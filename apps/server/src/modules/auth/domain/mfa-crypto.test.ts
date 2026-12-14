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

  it("rejects a wrong key length", () => {
    expect(() => parseMfaEncryptionKey(Buffer.alloc(16).toString("base64"))).toThrow(
      /32 bytes/,
    );
  });

  it("rejects a 63-char hex string via the base64 length check", () => {
    expect(() => parseMfaEncryptionKey("a".repeat(63))).toThrow(/32 bytes/);
  });

  it("rejects a non-hex 64-char string via the base64 length check", () => {
    expect(() => parseMfaEncryptionKey("g".repeat(64))).toThrow(/32 bytes/);
  });

  it("round-trips a secret", () => {
    const key = parseMfaEncryptionKey(Buffer.alloc(32, 9).toString("base64"));
    const enc = encryptSecret("JBSWY3DPEHPK3PXP", key);
    expect(decryptSecret(enc, key)).toBe("JBSWY3DPEHPK3PXP");
  });

  it("fails decrypt when ciphertext is tampered", () => {
    const key = parseMfaEncryptionKey(Buffer.alloc(32, 9).toString("base64"));
    const enc = encryptSecret("secret", key);
    const buf = Buffer.from(enc, "base64");
    buf[buf.length - 1] ^= 0xff;
    expect(() => decryptSecret(buf.toString("base64"), key)).toThrow();
  });
});
