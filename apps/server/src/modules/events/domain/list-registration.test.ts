import type { RegistrationStatus } from "@lcc/contracts";
import { describe, expect, it } from "vitest";
import { toListRegistration } from "./list-registration.js";

const OTHER: RegistrationStatus[] = [
  "registered",
  "offer_expired",
  "cancelled",
  "attended",
  "no_show",
];

describe("toListRegistration (spec 0046 / 0048 / 0049)", () => {
  it("uses dense displayPosition when waitlisted", () => {
    expect(
      toListRegistration({ status: "waitlisted", waitlistPosition: 5 }, 2),
    ).toEqual({
      status: "waitlisted",
      waitlistPosition: 2,
      offerExpiresAt: null,
    });
  });

  it("does not fall back to ticket when displayPosition omitted", () => {
    expect(toListRegistration({ status: "waitlisted", waitlistPosition: 3 })).toEqual({
      status: "waitlisted",
      waitlistPosition: null,
      offerExpiresAt: null,
    });
  });

  it("allows explicit null displayPosition", () => {
    expect(
      toListRegistration({ status: "waitlisted", waitlistPosition: 4 }, null),
    ).toEqual({
      status: "waitlisted",
      waitlistPosition: null,
      offerExpiresAt: null,
    });
  });

  it("sets offerExpiresAt only when offered", () => {
    const expires = "2030-05-01T13:00:00.000Z";
    expect(
      toListRegistration({ status: "offered", waitlistPosition: null }, null, expires),
    ).toEqual({
      status: "offered",
      waitlistPosition: null,
      offerExpiresAt: expires,
    });
  });

  it("nulls offerExpiresAt when offered without pending offer", () => {
    expect(
      toListRegistration({ status: "offered", waitlistPosition: null }, null, null),
    ).toEqual({
      status: "offered",
      waitlistPosition: null,
      offerExpiresAt: null,
    });
  });

  it("ignores offerExpiresAt for waitlisted", () => {
    expect(
      toListRegistration(
        { status: "waitlisted", waitlistPosition: 1 },
        1,
        "2030-05-01T13:00:00.000Z",
      ),
    ).toEqual({
      status: "waitlisted",
      waitlistPosition: 1,
      offerExpiresAt: null,
    });
  });

  it.each(OTHER)("nulls position and expiry for status %s", (status) => {
    expect(
      toListRegistration(
        { status, waitlistPosition: 1 },
        9,
        "2030-05-01T13:00:00.000Z",
      ),
    ).toEqual({
      status,
      waitlistPosition: null,
      offerExpiresAt: null,
    });
  });
});
