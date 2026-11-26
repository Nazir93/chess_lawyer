import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { DbModule } from "./db/db.module.js";
import { validateEnv } from "./env.js";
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
    NotificationsModule,
    RatingModule,
    SettingsModule,
    AuditModule,
  ],
})
export class AppWorkerModule {}
