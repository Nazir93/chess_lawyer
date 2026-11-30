import { describe, expect, it } from "vitest";
import { showEventRegisterCta } from "./event-card-cta.js";

const cutoff = "2030-06-01T12:00:00.000Z";
const now = new Date("2030-05-01T12:00:00.000Z");

describe("showEventRegisterCta (spec 0043 AC-4)", () => {
  it("allows published before cutoff with no registration", () => {
    expect(
      showEventRegisterCta({
        status: "published",
        cutoffAt: cutoff,
        myRegistration: null,
        now,
      }),
    ).toBe(true);
  });

  it("blocks after cutoff", () => {
    expect(
      showEventRegisterCta({
        status: "published",
        cutoffAt: cutoff,
        myRegistration: null,
        now: new Date("2030-07-01T00:00:00.000Z"),
      }),
    ).toBe(false);
  });

  it("blocks registered / waitlisted / offered / attended / no_show", () => {
    for (const status of [
      "registered",
      "waitlisted",
      "offered",
      "attended",
      "no_show",
    ] as const) {
      expect(
        showEventRegisterCta({
          status: "published",
          cutoffAt: cutoff,
          myRegistration: { status },
          now,
        }),
      ).toBe(false);
    }
  });

  it("blocks exactly at cutoff", () => {
    expect(
      showEventRegisterCta({
        status: "published",
        cutoffAt: cutoff,
        myRegistration: null,
        now: new Date(cutoff),
      }),
    ).toBe(false);
  });

  it("allows cancelled and offer_expired to re-open", () => {
    expect(
      showEventRegisterCta({
        status: "published",
        cutoffAt: cutoff,
        myRegistration: { status: "cancelled" },
        now,
      }),
    ).toBe(true);
    expect(
      showEventRegisterCta({
        status: "published",
        cutoffAt: cutoff,
        myRegistration: { status: "offer_expired" },
        now,
      }),
    ).toBe(true);
  });

  it("blocks registration_closed", () => {
    expect(
      showEventRegisterCta({
        status: "registration_closed",
        cutoffAt: cutoff,
        myRegistration: null,
        now,
      }),
    ).toBe(false);
  });
});
