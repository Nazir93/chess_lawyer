import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { DbModule } from "./db/db.module.js";
import { ObservabilityModule } from "./infra/observability/index.js";
import { QueueHealthService } from "./infra/observability/queue-health.service.js";
import { ValkeyModule } from "./infra/valkey/valkey.module.js";
import { validateEnv } from "./env.js";
import { AccessModule } from "./modules/access/index.js";
import { AuthModule } from "./modules/auth/index.js";
import { LeadsModule } from "./modules/leads/index.js";
import { NotificationsModule } from "./modules/notifications/index.js";
import { RatingModule } from "./modules/rating/index.js";
import { SettingsModule } from "./modules/settings/index.js";
import { AuditModule } from "./modules/audit/index.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    DbModule,
    ValkeyModule,
    ObservabilityModule,
    AccessModule,
    AuthModule,
    LeadsModule,
    NotificationsModule,
    RatingModule,
    SettingsModule,
    AuditModule,
  ],
  providers: [QueueHealthService],
})
export class AppWorkerModule {}
