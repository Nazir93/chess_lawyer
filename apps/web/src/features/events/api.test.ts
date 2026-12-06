import { describe, expect, it } from "vitest";
import { coverFromFileId } from "./api.js";

describe("coverFromFileId", () => {
  it("returns undefined for nullish ids", () => {
    expect(coverFromFileId(null)).toBeUndefined();
    expect(coverFromFileId(undefined)).toBeUndefined();
    expect(coverFromFileId("")).toBeUndefined();
  });

  it("builds content URL for a file id", () => {
    expect(coverFromFileId("11111111-1111-1111-1111-111111111111")).toBe(
      "/v1/files/11111111-1111-1111-1111-111111111111/content",
    );
  });
});
