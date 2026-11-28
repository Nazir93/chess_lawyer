import { describe, expect, it } from "vitest";
import { announcementStatus, bodyPreview, isMemberVisible } from "./body-preview.js";

describe("bodyPreview", () => {
  it("collapses whitespace and truncates with ellipsis", () => {
    expect(bodyPreview("  hello\n\nworld  ")).toBe("hello world");
    const long = "а".repeat(200);
    const preview = bodyPreview(long);
    expect([...preview].length).toBe(160);
    expect(preview.endsWith("…")).toBe(true);
  });
});

describe("announcementStatus", () => {
  it("derives draft published unpublished", () => {
    expect(announcementStatus({ publishedAt: null, unpublishedAt: null })).toBe(
      "draft",
    );
    expect(
      announcementStatus({
        publishedAt: new Date(),
        unpublishedAt: null,
      }),
    ).toBe("published");
    expect(
      announcementStatus({
        publishedAt: new Date(),
        unpublishedAt: new Date(),
      }),
    ).toBe("unpublished");
  });
});

describe("isMemberVisible", () => {
  it("only published and not unpublished", () => {
    expect(isMemberVisible({ publishedAt: new Date(), unpublishedAt: null })).toBe(
      true,
    );
    expect(
      isMemberVisible({
        publishedAt: new Date(),
        unpublishedAt: new Date(),
      }),
    ).toBe(false);
  });
});
