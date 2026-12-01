import { describe, expect, it } from "vitest";
import { showUpcomingStatusBadge } from "./event-list-chrome.js";

describe("showUpcomingStatusBadge (spec 0045 AC-4)", () => {
  it("hides for open published", () => {
    expect(showUpcomingStatusBadge("published")).toBe(false);
  });

  it("shows for registration_closed and cancelled", () => {
    expect(showUpcomingStatusBadge("registration_closed")).toBe(true);
    expect(showUpcomingStatusBadge("cancelled")).toBe(true);
  });

  it("hides for completed (past tab owns badge)", () => {
    expect(showUpcomingStatusBadge("completed")).toBe(false);
  });
});
