import { describe, expect, it } from "vitest";
import { t } from "@lcc/i18n";
import {
  offerAcceptErrorMessage,
  registrationPanelKind,
} from "./offer-accept-error.js";

describe("offerAcceptErrorMessage (spec 0075)", () => {
  it("maps known codes to Russian copy", () => {
    expect(offerAcceptErrorMessage("offer_expired")).toBe(t("events.offerExpired"));
    expect(offerAcceptErrorMessage("event_full")).toBe(t("events.fullError"));
    expect(offerAcceptErrorMessage("other")).toBe(t("events.offerError"));
    expect(offerAcceptErrorMessage(undefined)).toBe(t("events.offerError"));
  });
});

describe("registrationPanelKind (spec 0075)", () => {
  it("picks registered / waitlisted / offer states", () => {
    expect(
      registrationPanelKind({
        status: "registered",
        remainingMs: 0,
        showRegisterCta: true,
      }),
    ).toBe("registered");
    expect(
      registrationPanelKind({
        status: "waitlisted",
        remainingMs: 0,
        showRegisterCta: false,
      }),
    ).toBe("waitlisted");
    expect(
      registrationPanelKind({
        status: "offered",
        offerId: "o1",
        offerExpiresAt: "2099-01-01T00:00:00.000Z",
        remainingMs: 60_000,
        showRegisterCta: false,
      }),
    ).toBe("offered");
    expect(
      registrationPanelKind({
        status: "offered",
        offerId: "o1",
        offerExpiresAt: "2000-01-01T00:00:00.000Z",
        remainingMs: 0,
        showRegisterCta: false,
      }),
    ).toBe("offer_expired");
    expect(
      registrationPanelKind({
        status: null,
        remainingMs: 0,
        showRegisterCta: true,
      }),
    ).toBe("register_cta");
    expect(
      registrationPanelKind({
        status: null,
        remainingMs: 0,
        showRegisterCta: false,
      }),
    ).toBe("none");
  });
});
