import { ConsoleLogger } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { LOG_REDACT_PATHS } from "./log-redaction.js";

describe("LOG_REDACT_PATHS (AC-2)", () => {
  it("includes cookie, authorization, and initData", () => {
    expect(LOG_REDACT_PATHS).toContain("cookie");
    expect(LOG_REDACT_PATHS).toContain("authorization");
    expect(LOG_REDACT_PATHS).toContain("initData");
    expect(LOG_REDACT_PATHS).toContain("password");
    expect(LOG_REDACT_PATHS).toContain("dsn");
  });

  it("ConsoleLogger masks redacted keys in JSON output", () => {
    const lines: string[] = [];
    const write = vi
      .spyOn(process.stdout, "write")
      .mockImplementation((chunk: string | Uint8Array) => {
        lines.push(String(chunk));
        return true;
      });
    try {
      const logger = new ConsoleLogger({
        json: true,
        redact: [...LOG_REDACT_PATHS],
      });
      logger.log("probe", {
        cookie: "session=secret",
        authorization: "Bearer x",
        initData: "query=1",
        safe: "ok",
      });
      const joined = lines.join("");
      expect(joined).toContain("[REDACTED]");
      expect(joined).not.toContain("session=secret");
      expect(joined).not.toContain("Bearer x");
      expect(joined).toContain("ok");
    } finally {
      write.mockRestore();
    }
  });
});
