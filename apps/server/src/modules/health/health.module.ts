import { Module } from "@nestjs/common";
import { DbModule } from "../../db/db.module.js";
import { HealthController } from "./health.controller.js";
import { PostgresHealthIndicator } from "./postgres.indicator.js";

@Module({
  imports: [DbModule],
  controllers: [HealthController],
  providers: [PostgresHealthIndicator],
})
export class HealthModule {}
