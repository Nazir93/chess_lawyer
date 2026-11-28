import { describe, expect, it } from "vitest";
import { assertUploadConstraints, MAX_FILE_BYTES } from "./image-rules.js";

describe("assertUploadConstraints", () => {
  it("accepts jpeg under limit", () => {
    expect(assertUploadConstraints({ mime: "image/jpeg", sizeBytes: 1024 })).toEqual({
      ok: true,
    });
  });

  it("rejects oversize and bad mime", () => {
    expect(
      assertUploadConstraints({
        mime: "image/jpeg",
        sizeBytes: MAX_FILE_BYTES + 1,
      }),
    ).toEqual({ ok: false, code: "file_invalid" });
    expect(assertUploadConstraints({ mime: "image/gif", sizeBytes: 100 })).toEqual({
      ok: false,
      code: "file_invalid",
    });
  });
});
