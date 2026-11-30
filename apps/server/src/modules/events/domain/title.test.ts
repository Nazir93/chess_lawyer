import { describe, expect, it } from "vitest";
import { defaultCutoffAt, defaultEventTitle } from "./title.js";

describe("defaultEventTitle / cutoff", () => {
  it("builds venue plus Moscow local date", () => {
    const title = defaultEventTitle(
      "Клубный зал",
      new Date("2030-06-15T18:00:00.000Z"),
    );
    expect(title.startsWith("Клубный зал,")).toBe(true);
    expect(title).toMatch(/2030/);
  });

  it("subtracts BR08 hours for cutoff", () => {
    const start = new Date("2030-06-15T18:00:00.000Z");
    const cutoff = defaultCutoffAt(start, 24);
    expect(cutoff.toISOString()).toBe("2030-06-14T18:00:00.000Z");
  });
});
