import { describe, expect, it } from "vitest";
import {
  consumeBackupCode,
  generateBackupCodes,
  hashBackupCode,
  hashBackupCodes,
  parseBackupHashes,
  serializeBackupHashes,
} from "./backup-codes.js";

describe("backup-codes", () => {
  const pepper = "test-pepper";

  it("generates 10 unique codes", () => {
    const codes = generateBackupCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
  });

  it("consumes a matching code once", () => {
    const codes = ["AABBCCDDEE", "1122334455"];
    const hashes = hashBackupCodes(codes, pepper);
    const next = consumeBackupCode(hashes, "aabb-ccdd-ee", pepper);
    expect(next).toHaveLength(1);
    expect(next![0]).toBe(hashBackupCode("1122334455", pepper));
    expect(consumeBackupCode(next!, "AABBCCDDEE", pepper)).toBeNull();
  });

  it("roundtrips hash serialization", () => {
    const hashes = hashBackupCodes(["AAAA", "BBBB"], pepper);
    expect(parseBackupHashes(serializeBackupHashes(hashes))).toEqual(hashes);
  });
});
