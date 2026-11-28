import { Controller, Get, Res, ServiceUnavailableException } from "@nestjs/common";
import { Public } from "@nestjs/authentication";
import { DrainService } from "../../infra/observability/index.js";
import { PostgresHealthIndicator } from "./postgres.indicator.js";

@Controller()
export class HealthController {
  constructor(
    private readonly postgres: PostgresHealthIndicator,
    private readonly drain: DrainService,
  ) {}

  @Public()
  @Get("live")
  live() {
    return { status: "ok" as const };
  }

  @Public()
  @Get("ready")
  async ready() {
    await this.assertReady();
    return {
      status: "ok" as const,
      checks: { postgres: "up" as const },
    };
  }

  /** Empty body for public `/api/healthz` via Caddy (spec 0031 AC-2). */
  @Public()
  @Get("healthz")
  async healthz(
    @Res({ passthrough: true })
    res: {
      statusCode: number;
      setHeader: (n: string, v: string) => void;
    },
  ): Promise<string> {
    await this.assertReady();
    res.statusCode = 200;
    res.setHeader("content-type", "text/plain");
    return "";
  }

  private async assertReady(): Promise<void> {
    if (this.drain.isDraining()) {
      throw new ServiceUnavailableException({
        status: "error",
        checks: { draining: "true" },
      });
    }
    const check = await this.postgres.ping();
    if (!check.up) {
      throw new ServiceUnavailableException({
        status: "error",
        checks: { postgres: "down" },
      });
    }
  }
}
