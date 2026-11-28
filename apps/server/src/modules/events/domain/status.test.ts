import { describe, expect, it } from "vitest";
import { canTransition, isEditable } from "./status.js";

describe("event status transitions", () => {
  it("allows draft to published and cancelled", () => {
    expect(canTransition("draft", "published")).toBe(true);
    expect(canTransition("draft", "cancelled")).toBe(true);
    expect(canTransition("draft", "completed")).toBe(false);
  });

  it("allows published to registration_closed, cancelled, completed", () => {
    expect(canTransition("published", "registration_closed")).toBe(true);
    expect(canTransition("published", "cancelled")).toBe(true);
    expect(canTransition("published", "completed")).toBe(true);
    expect(canTransition("published", "draft")).toBe(false);
  });

  it("blocks transitions from terminal statuses", () => {
    expect(canTransition("cancelled", "published")).toBe(false);
    expect(canTransition("completed", "cancelled")).toBe(false);
  });

  it("marks only draft and published as editable", () => {
    expect(isEditable("draft")).toBe(true);
    expect(isEditable("published")).toBe(true);
    expect(isEditable("registration_closed")).toBe(false);
    expect(isEditable("cancelled")).toBe(false);
  });
});
