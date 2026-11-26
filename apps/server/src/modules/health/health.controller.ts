import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { Public } from "@nestjs/authentication";
import { PostgresHealthIndicator } from "./postgres.indicator.js";

@Controller()
export class HealthController {
  constructor(private readonly postgres: PostgresHealthIndicator) {}

  @Public()
  @Get("live")
  live() {
    return { status: "ok" as const };
  }

  @Public()
  @Get("ready")
  async ready() {
    const check = await this.postgres.ping();
    if (!check.up) {
      // Keep driver details out of the response; log at the indicator/call site later.
      throw new ServiceUnavailableException({
        status: "error",
        checks: { postgres: "down" },
      });
    }
    return {
      status: "ok" as const,
      checks: { postgres: "up" as const },
    };
  }
}
