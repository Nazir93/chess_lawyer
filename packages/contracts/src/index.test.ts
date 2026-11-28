import { describe, expect, it } from "vitest";
import {
  ErrorBodySchema,
  HealthLiveResponseSchema,
  HealthReadyResponseSchema,
  IssueInviteBodySchema,
  IssueInviteResponseSchema,
  RedeemInviteBodySchema,
  RedeemInviteResponseSchema,
} from "./index.js";

describe("contracts health schemas", () => {
  it("parses a live response", () => {
    expect(HealthLiveResponseSchema.parse({ status: "ok" })).toEqual({
      status: "ok",
    });
  });

  it("parses a ready response", () => {
    expect(
      HealthReadyResponseSchema.parse({
        status: "ok",
        checks: { postgres: "up" },
      }),
    ).toEqual({ status: "ok", checks: { postgres: "up" } });
  });

  it("rejects an invalid live status", () => {
    expect(() => HealthLiveResponseSchema.parse({ status: "nope" })).toThrow();
  });

  it("parses an error body", () => {
    expect(
      ErrorBodySchema.parse({ code: "X", message: "fail", requestId: "1" }),
    ).toEqual({ code: "X", message: "fail", requestId: "1" });
  });
});

describe("contracts invite schemas", () => {
  // covers: AC-1
  it("accepts issue body for named and group", () => {
    expect(IssueInviteBodySchema.parse({ kind: "named" })).toEqual({
      kind: "named",
    });
    expect(
      IssueInviteBodySchema.parse({
        kind: "group",
        intendedFor: "cohort",
        maxUses: 5,
      }),
    ).toMatchObject({ kind: "group", maxUses: 5 });
  });

  // covers: AC-1
  it("rejects group maxUses above 20", () => {
    expect(() => IssueInviteBodySchema.parse({ kind: "group", maxUses: 21 })).toThrow();
  });

  // covers: AC-1, AC-3
  it("parses issue and redeem response shapes", () => {
    const issued = IssueInviteResponseSchema.parse({
      id: "11111111-1111-4111-8111-111111111111",
      kind: "named",
      intendedFor: null,
      expiresAt: "2026-12-01T00:00:00.000Z",
      maxUses: 1,
      status: "active",
      code: "abc",
      startParam: "invite_abc",
      appLink: "https://app.test/?invite=abc",
      telegramLink: null,
    });
    expect(issued.startParam).toBe("invite_abc");

    expect(RedeemInviteBodySchema.parse({ code: "abc" })).toEqual({
      code: "abc",
    });
    expect(
      RedeemInviteResponseSchema.parse({
        inviteId: "11111111-1111-4111-8111-111111111111",
        kind: "group",
        next: "application",
      }),
    ).toEqual({
      inviteId: "11111111-1111-4111-8111-111111111111",
      kind: "group",
      next: "application",
    });
  });
});
