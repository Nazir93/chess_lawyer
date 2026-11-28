import { describe, expect, it } from "vitest";
import { canCheckIn, isNoShowCandidate } from "./checkin.js";

describe("checkin domain", () => {
  it("allows registered and attended", () => {
    expect(canCheckIn("registered")).toEqual({ ok: true });
    expect(canCheckIn("attended")).toEqual({ ok: true });
    expect(canCheckIn("waitlisted").ok).toBe(false);
  });

  it("marks only registered as no_show candidates", () => {
    expect(isNoShowCandidate("registered")).toBe(true);
    expect(isNoShowCandidate("attended")).toBe(false);
    expect(isNoShowCandidate("waitlisted")).toBe(false);
  });
});
