import { describe, expect, it } from "vitest";
import { statusTone } from "./status-tone.js";

describe("statusTone", () => {
  it("maps event and registration statuses", () => {
    expect(statusTone("event", "published")).toBe("success");
    expect(statusTone("event", "cancelled")).toBe("danger");
    expect(statusTone("registration", "waitlisted")).toBe("warning");
    expect(statusTone("registration", "no_show")).toBe("danger");
  });

  it("falls back to neutral for unknown", () => {
    expect(statusTone("event", "mystery")).toBe("neutral");
  });
});
