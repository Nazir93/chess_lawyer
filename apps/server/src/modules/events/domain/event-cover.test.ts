import { describe, expect, it } from "vitest";
import { resolveEventCoverFileId } from "./event-cover.js";

describe("resolveEventCoverFileId (0080 AC-4)", () => {
  it("prefers the event cover", () => {
    expect(resolveEventCoverFileId("event", "venue")).toBe("event");
  });

  it("falls back to the venue cover", () => {
    expect(resolveEventCoverFileId(null, "venue")).toBe("venue");
  });

  it("returns null when neither is set", () => {
    expect(resolveEventCoverFileId(null, null)).toBeNull();
  });
});
