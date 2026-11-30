import { describe, expect, it } from "vitest";
import { DrainService } from "./drain.service.js";

describe("DrainService (AC-3)", () => {
  it("starts not draining", () => {
    expect(new DrainService().isDraining()).toBe(false);
  });

  it("beginDrain flips the flag immediately", () => {
    const drain = new DrainService();
    drain.beginDrain();
    expect(drain.isDraining()).toBe(true);
  });
});
