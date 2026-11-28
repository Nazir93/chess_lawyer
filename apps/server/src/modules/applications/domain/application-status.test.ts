import { describe, expect, it } from "vitest";
import {
  canTransition,
  decideTransition,
  isOpenStatus,
  targetStatus,
} from "./application-status.js";

describe("application status transitions", () => {
  it("allows candidate submit from draft and needs_info", () => {
    expect(canTransition("draft", "submit", "candidate")).toBe(true);
    expect(canTransition("needs_info", "submit", "candidate")).toBe(true);
    expect(canTransition("submitted", "submit", "candidate")).toBe(false);
    expect(canTransition("draft", "submit", "admin")).toBe(false);
  });

  it("allows candidate withdraw only while open", () => {
    expect(canTransition("draft", "withdraw", "candidate")).toBe(true);
    expect(canTransition("submitted", "withdraw", "candidate")).toBe(true);
    expect(canTransition("needs_info", "withdraw", "candidate")).toBe(true);
    expect(canTransition("approved", "withdraw", "candidate")).toBe(false);
    expect(canTransition("rejected", "withdraw", "candidate")).toBe(false);
  });

  it("allows admin needs_info / approve / reject only from reviewable", () => {
    expect(canTransition("submitted", "needs_info", "admin")).toBe(true);
    expect(canTransition("needs_info", "approve", "admin")).toBe(true);
    expect(canTransition("submitted", "reject", "admin")).toBe(true);
    expect(canTransition("draft", "approve", "admin")).toBe(false);
    expect(canTransition("approved", "reject", "admin")).toBe(false);
    expect(canTransition("submitted", "approve", "candidate")).toBe(false);
  });

  it("decideTransition returns next status or invalid_transition", () => {
    expect(
      decideTransition({ from: "draft", action: "submit", actor: "candidate" }),
    ).toEqual({
      ok: true,
      next: "submitted",
    });
    expect(
      decideTransition({ from: "draft", action: "approve", actor: "admin" }),
    ).toEqual({ ok: false, code: "application_invalid_transition" });
    expect(targetStatus("reject")).toBe("rejected");
  });

  it("marks open statuses", () => {
    expect(isOpenStatus("draft")).toBe(true);
    expect(isOpenStatus("withdrawn")).toBe(false);
  });
});
