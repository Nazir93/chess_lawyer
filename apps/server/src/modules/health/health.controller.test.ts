import { describe, expect, it, vi } from "vitest";
import { ServiceUnavailableException } from "@nestjs/common";
import type { DrainService } from "../../infra/observability/index.js";
import { HealthController } from "./health.controller.js";
import type { PostgresHealthIndicator } from "./postgres.indicator.js";

function drain(draining = false): DrainService {
  return {
    isDraining: () => draining,
  } as unknown as DrainService;
}

describe("HealthController", () => {
  it("live returns ok without touching postgres", () => {
    const postgres = {
      ping: vi.fn(),
    } as unknown as PostgresHealthIndicator;
    const controller = new HealthController(postgres, drain());
    expect(controller.live()).toEqual({ status: "ok" });
    expect(postgres.ping).not.toHaveBeenCalled();
  });

  it("ready returns ok when postgres is up", async () => {
    const postgres = {
      ping: vi.fn().mockResolvedValue({ up: true }),
    } as unknown as PostgresHealthIndicator;
    const controller = new HealthController(postgres, drain());
    await expect(controller.ready()).resolves.toEqual({
      status: "ok",
      checks: { postgres: "up" },
    });
  });

  it("ready throws 503 when draining (AC-3)", async () => {
    const postgres = {
      ping: vi.fn(),
    } as unknown as PostgresHealthIndicator;
    const controller = new HealthController(postgres, drain(true));
    await expect(controller.ready()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(postgres.ping).not.toHaveBeenCalled();
  });

  it("healthz returns empty string when ready (AC-2)", async () => {
    const postgres = {
      ping: vi.fn().mockResolvedValue({ up: true }),
    } as unknown as PostgresHealthIndicator;
    const controller = new HealthController(postgres, drain());
    const res = {
      statusCode: 0,
      setHeader: vi.fn(),
    };
    await expect(controller.healthz(res)).resolves.toBe("");
    expect(res.statusCode).toBe(200);
  });

  it("ready throws 503 when postgres is down without leaking driver details", async () => {
    const postgres = {
      ping: vi.fn().mockResolvedValue({
        up: false,
        message: 'password authentication failed for user "lcc"',
      }),
    } as unknown as PostgresHealthIndicator;
    const controller = new HealthController(postgres, drain());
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
