import { describe, expect, it } from "vitest";
import { toListRegistration } from "./list-registration.js";

describe("toListRegistration (spec 0046)", () => {
  it("keeps waitlistPosition when waitlisted", () => {
    expect(toListRegistration({ status: "waitlisted", waitlistPosition: 3 })).toEqual({
      status: "waitlisted",
      waitlistPosition: 3,
    });
  });

  it("nulls position when waitlisted without number", () => {
    expect(
      toListRegistration({ status: "waitlisted", waitlistPosition: null }),
    ).toEqual({ status: "waitlisted", waitlistPosition: null });
  });

  it("nulls position for non-waitlisted statuses", () => {
    expect(toListRegistration({ status: "registered", waitlistPosition: 1 })).toEqual({
      status: "registered",
      waitlistPosition: null,
    });
  });
});
