import { describe, expect, it } from "vitest";
import {
  canOnsiteRegister,
  canPromoteFromWaitlist,
  canRegister,
  canUnregister,
} from "./registration.js";

describe("canRegister", () => {
  const base = {
    eventStatus: "published",
    cutoffAt: new Date("2030-01-02T00:00:00.000Z"),
    now: new Date("2030-01-01T00:00:00.000Z"),
    capacity: 2,
    registeredCount: 1,
  };

  it("allows when open and seats remain", () => {
    expect(canRegister(base)).toEqual({ ok: true, mode: "register" });
  });

  it("waitlists when full and rejects after cutoff", () => {
    expect(canRegister({ ...base, eventStatus: "draft" }).ok).toBe(false);
    const afterCutoff = canRegister({
      ...base,
      now: new Date("2030-01-03T00:00:00.000Z"),
    });
    expect(afterCutoff.ok).toBe(false);
    if (!afterCutoff.ok) expect(afterCutoff.code).toBe("event_cutoff_passed");
    const full = canRegister({ ...base, registeredCount: 2 });
    expect(full).toEqual({ ok: true, mode: "waitlist" });
  });

  it("allows unlimited capacity", () => {
    expect(canRegister({ ...base, capacity: null, registeredCount: 999 })).toEqual({
      ok: true,
      mode: "register",
    });
  });
});

describe("canOnsiteRegister", () => {
  it("allows published/registration_closed with seats", () => {
    expect(
      canOnsiteRegister({
        eventStatus: "published",
        capacity: 10,
        registeredCount: 3,
      }),
    ).toEqual({ ok: true });
    expect(
      canOnsiteRegister({
        eventStatus: "registration_closed",
        capacity: null,
        registeredCount: 99,
      }),
    ).toEqual({ ok: true });
  });

  it("rejects full and non-open events", () => {
    expect(
      canOnsiteRegister({
        eventStatus: "published",
        capacity: 2,
        registeredCount: 2,
      }),
    ).toEqual({ ok: false, code: "event_full" });
    expect(
      canOnsiteRegister({
        eventStatus: "completed",
        capacity: 10,
        registeredCount: 0,
      }).ok,
    ).toBe(false);
  });
});

describe("canPromoteFromWaitlist", () => {
  const open = {
    eventStatus: "published",
    reservedOfferCount: 0,
  };

  it("allows waitlisted or offered when seats remain", () => {
    expect(
      canPromoteFromWaitlist({
        ...open,
        registrationStatus: "waitlisted",
        capacity: 10,
        registeredCount: 3,
      }),
    ).toEqual({ ok: true });
    expect(
      canPromoteFromWaitlist({
        ...open,
        registrationStatus: "offered",
        capacity: 10,
        registeredCount: 3,
        reservedOfferCount: 0,
      }),
    ).toEqual({ ok: true });
    expect(
      canPromoteFromWaitlist({
        ...open,
        registrationStatus: "waitlisted",
        capacity: null,
        registeredCount: 99,
      }),
    ).toEqual({ ok: true });
  });

  it("rejects wrong status, closed event, or full (including reserved offers)", () => {
    expect(
      canPromoteFromWaitlist({
        ...open,
        registrationStatus: "registered",
        capacity: 10,
        registeredCount: 1,
      }),
    ).toEqual({ ok: false, code: "registration_not_waitlisted" });
    expect(
      canPromoteFromWaitlist({
        ...open,
        eventStatus: "cancelled",
        registrationStatus: "waitlisted",
        capacity: 10,
        registeredCount: 0,
      }),
    ).toEqual({ ok: false, code: "event_not_open" });
    expect(
      canPromoteFromWaitlist({
        ...open,
        registrationStatus: "waitlisted",
        capacity: 2,
        registeredCount: 2,
      }),
    ).toEqual({ ok: false, code: "event_full" });
    expect(
      canPromoteFromWaitlist({
        ...open,
        registrationStatus: "waitlisted",
        capacity: 2,
        registeredCount: 1,
        reservedOfferCount: 1,
      }),
    ).toEqual({ ok: false, code: "event_full" });
  });
});

describe("canUnregister", () => {
  it("allows cancel of registered before cutoff", () => {
    expect(
      canUnregister({
        status: "registered",
        cutoffAt: new Date("2030-01-02T00:00:00.000Z"),
        now: new Date("2030-01-01T00:00:00.000Z"),
      }),
    ).toEqual({ ok: true });
  });

  it("is idempotent for already cancelled", () => {
    expect(
      canUnregister({
        status: "cancelled",
        cutoffAt: new Date("2030-01-02T00:00:00.000Z"),
        now: new Date("2030-01-03T00:00:00.000Z"),
      }),
    ).toEqual({ ok: true });
  });
});
