import { t } from "@lcc/i18n";
import { describe, expect, it } from "vitest";
import { eventCardCtaLabel } from "./event-card-cta-label.js";

const cutoff = "2030-06-01T12:00:00.000Z";
const now = new Date("2030-05-01T12:00:00.000Z");

describe("eventCardCtaLabel (spec 0046 AC-3)", () => {
  it("shows waitlist position when waitlisted", () => {
    expect(
      eventCardCtaLabel({
        status: "published",
        cutoffAt: cutoff,
        myRegistration: { status: "waitlisted", waitlistPosition: 2 },
        now,
      }),
    ).toBe(t("events.waitlistedCta", { position: "2" }));
  });

  it("fallback when waitlisted without position", () => {
    expect(
      eventCardCtaLabel({
        status: "published",
        cutoffAt: cutoff,
        myRegistration: { status: "waitlisted", waitlistPosition: null },
        now,
      }),
    ).toBe(t("events.waitlistedCtaUnknown"));
  });

  it("register when open and no registration", () => {
    expect(
      eventCardCtaLabel({
        status: "published",
        cutoffAt: cutoff,
        myRegistration: null,
        now,
      }),
    ).toBe(t("actions.register"));
  });

  it("open detail when registered", () => {
    expect(
      eventCardCtaLabel({
        status: "published",
        cutoffAt: cutoff,
        myRegistration: { status: "registered", waitlistPosition: null },
        now,
      }),
    ).toBe(t("events.openDetail"));
  });

  it("open detail when cancelled even if waitlisted", () => {
    expect(
      eventCardCtaLabel({
        status: "cancelled",
        cutoffAt: cutoff,
        myRegistration: { status: "waitlisted", waitlistPosition: 1 },
        now,
      }),
    ).toBe(t("events.openDetail"));
  });
});
