import { describe, expect, it } from "vitest";
import { issueCardToken, verifyCardToken } from "./card-token.js";

const secret = "test-card-secret";

describe("card token", () => {
  it("issues and verifies within TTL", () => {
    const now = 1_700_000_000_000;
    const { token, payload } = issueCardToken({
      membershipId: "11111111-1111-1111-1111-111111111111",
      ttlSeconds: 60,
      secret,
      nowMs: now,
    });
    expect(token.startsWith("lcc1.")).toBe(true);
    expect(token.includes(payload.mid)).toBe(false);
    const ok = verifyCardToken(token, secret, now + 30_000);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.payload.mid).toBe(payload.mid);
      expect(ok.payload.jti).toBe(payload.jti);
    }
  });

  it("rejects expired and tampered tokens", () => {
    const now = 1_700_000_000_000;
    const { token } = issueCardToken({
      membershipId: "11111111-1111-1111-1111-111111111111",
      ttlSeconds: 60,
      secret,
      nowMs: now,
    });
    expect(verifyCardToken(token, secret, now + 61_000).ok).toBe(false);
    expect(verifyCardToken(token, "other", now).ok).toBe(false);
    expect(verifyCardToken(token.slice(0, -2) + "ab", secret, now).ok).toBe(false);
  });
});
