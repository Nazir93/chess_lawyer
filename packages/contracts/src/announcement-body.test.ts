import { describe, expect, it } from "vitest";
import { AnnouncementBodySchema } from "./index.js";

describe("AnnouncementBodySchema imageFileId (0080)", () => {
  const base = { title: "Notice", body: "Club update for members." };

  it("accepts optional nullable imageFileId", () => {
    const imageFileId = "33333333-3333-4333-8333-333333333333";
    expect(AnnouncementBodySchema.parse({ ...base, imageFileId })).toMatchObject({
      imageFileId,
    });
    expect(AnnouncementBodySchema.parse({ ...base, imageFileId: null })).toMatchObject({
      imageFileId: null,
    });
    expect(AnnouncementBodySchema.parse(base)).toMatchObject(base);
  });

  it("rejects invalid imageFileId", () => {
    expect(() =>
      AnnouncementBodySchema.parse({ ...base, imageFileId: "bad" }),
    ).toThrow();
  });
});
