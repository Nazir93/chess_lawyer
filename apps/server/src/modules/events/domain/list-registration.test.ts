import type { RegistrationStatus } from "@lcc/contracts";
import { describe, expect, it } from "vitest";
import { toListRegistration } from "./list-registration.js";

const NON_WAITLISTED: RegistrationStatus[] = [
  "registered",
  "offered",
  "offer_expired",
  "cancelled",
  "attended",
  "no_show",
];

describe("toListRegistration (spec 0046 / 0048)", () => {
  it("keeps waitlistPosition when waitlisted", () => {
    expect(toListRegistration({ status: "waitlisted", waitlistPosition: 3 })).toEqual({
      status: "waitlisted",
      waitlistPosition: 3,
    });
  });

  it("prefers dense displayPosition when provided", () => {
    expect(
      toListRegistration({ status: "waitlisted", waitlistPosition: 5 }, 2),
    ).toEqual({
      status: "waitlisted",
      waitlistPosition: 2,
    });
  });

  it("allows explicit null displayPosition over ticket", () => {
    expect(
      toListRegistration({ status: "waitlisted", waitlistPosition: 4 }, null),
    ).toEqual({ status: "waitlisted", waitlistPosition: null });
  });

  it("nulls position when waitlisted without number", () => {
    expect(
      toListRegistration({ status: "waitlisted", waitlistPosition: null }),
    ).toEqual({ status: "waitlisted", waitlistPosition: null });
  });

  it.each(NON_WAITLISTED)("nulls position for status %s", (status) => {
    expect(toListRegistration({ status, waitlistPosition: 1 })).toEqual({
      status,
      waitlistPosition: null,
    });
  });
});
