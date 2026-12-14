import { describe, expect, it } from "vitest";
import { filenameFromContentDisposition } from "./add-to-calendar.js";

describe("filenameFromContentDisposition", () => {
  it("uses the quoted filename", () => {
    expect(
      filenameFromContentDisposition(
        'attachment; filename="event-abc.ics"',
        "fallback.ics",
      ),
    ).toBe("event-abc.ics");
  });

  it("decodes UTF-8 filename*", () => {
    expect(
      filenameFromContentDisposition(
        "attachment; filename*=UTF-8''%D0%B2%D0%B5%D1%87%D0%B5%D1%80.ics",
        "fallback.ics",
      ),
    ).toBe("вечер.ics");
  });

  it("falls back when header is missing", () => {
    expect(filenameFromContentDisposition(null, "event.ics")).toBe("event.ics");
  });
});
