import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const packageRoot = resolve(fileURLToPath(new URL(".", import.meta.url)), "..");

describe("openapi generated from Zod", () => {
  it("includes health paths and component schemas", () => {
    const raw = readFileSync(resolve(packageRoot, "openapi.json"), "utf8");
    const doc = JSON.parse(raw) as {
      openapi?: string;
      info?: { title?: string; version?: string };
      paths?: Record<string, unknown>;
      components?: { schemas?: Record<string, unknown> };
    };

    expect(doc.openapi).toMatch(/^3\./);
    expect(doc.info?.title).toBeTruthy();
    expect(doc.paths?.["/live"]).toBeTruthy();
    expect(doc.paths?.["/ready"]).toBeTruthy();
    expect(doc.components?.schemas?.HealthLiveResponse).toBeTruthy();
    expect(doc.components?.schemas?.HealthReadyResponse).toBeTruthy();
    expect(doc.components?.schemas?.ErrorBody).toBeTruthy();
  });
});
