import { describe, expect, it } from "vitest";
import {
  DUMMY_ADMIN_PASSWORD_HASH,
  hashAdminPassword,
  verifyAdminPassword,
} from "./admin-password.js";

describe("admin password hashing", () => {
  it("round-trips a password", async () => {
    const hash = await hashAdminPassword("correct horse battery");
    expect(await verifyAdminPassword("correct horse battery", hash)).toBe(true);
    expect(await verifyAdminPassword("wrong", hash)).toBe(false);
  });

  it("rejects malformed encodings", async () => {
    expect(await verifyAdminPassword("x", "not-a-hash")).toBe(false);
    expect(await verifyAdminPassword("x", DUMMY_ADMIN_PASSWORD_HASH)).toBe(false);
  });
});
