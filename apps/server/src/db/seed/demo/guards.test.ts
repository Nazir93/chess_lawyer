import { describe, expect, it } from "vitest";
import { assertDemoSeedAllowed } from "./guards.js";

describe("assertDemoSeedAllowed", () => {
  it("allows local with localhost db", () => {
    const r = assertDemoSeedAllowed({
      appEnv: "local",
      databaseUrl: "postgresql://lcc:lcc@localhost:5433/lcc",
    });
    expect(r.ok).toBe(true);
  });

  it("allows staging", () => {
    const r = assertDemoSeedAllowed({
      appEnv: "staging",
      databaseUrl: "postgresql://lcc:lcc@127.0.0.1:5432/lcc",
    });
    expect(r.ok).toBe(true);
  });

  it("refuses unset APP_ENV", () => {
    const r = assertDemoSeedAllowed({
      appEnv: undefined,
      databaseUrl: "postgresql://lcc:lcc@localhost:5433/lcc",
    });
    expect(r.ok).toBe(false);
  });

  it("refuses blank APP_ENV", () => {
    const r = assertDemoSeedAllowed({
      appEnv: "  ",
      databaseUrl: "postgresql://lcc:lcc@localhost:5433/lcc",
    });
    expect(r.ok).toBe(false);
  });

  it("refuses production APP_ENV", () => {
    const r = assertDemoSeedAllowed({
      appEnv: "production",
      databaseUrl: "postgresql://lcc:lcc@localhost:5433/lcc",
    });
    expect(r.ok).toBe(false);
  });

  it("refuses production-like host", () => {
    const r = assertDemoSeedAllowed({
      appEnv: "local",
      databaseUrl: "postgresql://u:p@db.production.example:5432/lcc",
    });
    expect(r.ok).toBe(false);
  });

  it("refuses invalid DATABASE_URL", () => {
    const r = assertDemoSeedAllowed({
      appEnv: "local",
      databaseUrl: "not-a-url",
    });
    expect(r.ok).toBe(false);
  });
});
