import { describe, expect, it } from "vitest";
import { newId } from "./uuid.js";

describe("newId", () => {
  it("returns a UUID-shaped string", () => {
    const id = newId();
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it("returns distinct values", () => {
    expect(newId()).not.toBe(newId());
  });
});
