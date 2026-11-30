import { describe, expect, it } from "vitest";
import { parseSentryDsn } from "./glitchtip.filter.js";

describe("parseSentryDsn", () => {
  it("parses a GlitchTip DSN", () => {
    const parsed = parseSentryDsn("https://abc123@glitchtip.internal/5");
    expect(parsed).toEqual({
      scheme: "https",
      publicKey: "abc123",
      host: "glitchtip.internal",
      projectId: "5",
    });
  });

  it("returns null for garbage", () => {
    expect(parseSentryDsn("not-a-dsn")).toBeNull();
  });
});
