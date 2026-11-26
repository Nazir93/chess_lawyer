import { describe, expect, it, vi } from "vitest";
import { ServiceUnavailableException } from "@nestjs/common";
import { HealthController } from "./health.controller.js";
import type { PostgresHealthIndicator } from "./postgres.indicator.js";

describe("HealthController", () => {
  it("live returns ok without touching postgres", () => {
    const postgres = {
      ping: vi.fn(),
    } as unknown as PostgresHealthIndicator;
    const controller = new HealthController(postgres);
    expect(controller.live()).toEqual({ status: "ok" });
    expect(postgres.ping).not.toHaveBeenCalled();
  });

  it("ready returns ok when postgres is up", async () => {
    const postgres = {
      ping: vi.fn().mockResolvedValue({ up: true }),
    } as unknown as PostgresHealthIndicator;
    const controller = new HealthController(postgres);
    await expect(controller.ready()).resolves.toEqual({
      status: "ok",
      checks: { postgres: "up" },
    });
  });

  it("ready throws 503 when postgres is down without leaking driver details", async () => {
    const postgres = {
      ping: vi.fn().mockResolvedValue({
        up: false,
        message: 'password authentication failed for user "lcc"',
      }),
    } as unknown as PostgresHealthIndicator;
    const controller = new HealthController(postgres);
    let caught: unknown;
    try {
      await controller.ready();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ServiceUnavailableException);
    const body = (caught as ServiceUnavailableException).getResponse() as {
      status: string;
      checks: { postgres: string };
      message?: string;
    };
    expect(body).toEqual({ status: "error", checks: { postgres: "down" } });
    expect(body.message).toBeUndefined();
  });
});
