import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { AuthorizationModule } from "@nestjs/authorization";
import {
  ThrottlerGuard,
  ThrottlerModule,
  type ThrottlerGetTrackerFunction,
} from "@nestjs/throttler";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { DbModule } from "./db/db.module.js";
import { GlitchtipExceptionFilter } from "./infra/observability/glitchtip.filter.js";
import { ObservabilityModule } from "./infra/observability/index.js";
import { ValkeyModule } from "./infra/valkey/valkey.module.js";
import { type AppEnv, validateEnv } from "./env.js";
import { HealthModule } from "./modules/health/index.js";
import { AccessModule } from "./modules/access/index.js";
import { AdminModule } from "./modules/admin/index.js";
import { ApplicationsModule } from "./modules/applications/index.js";
import { AuditModule } from "./modules/audit/index.js";
import { AuthModule } from "./modules/auth/index.js";
import { ContentModule } from "./modules/content/index.js";
import { EventsModule } from "./modules/events/index.js";
import { FilesModule } from "./modules/files/index.js";
import { HomeModule } from "./modules/home/index.js";
import { InvitesModule } from "./modules/invites/index.js";
import { LeadsModule } from "./modules/leads/index.js";
import { MembershipModule } from "./modules/membership/index.js";
import { NotificationsModule } from "./modules/notifications/index.js";
import { ProfilesModule } from "./modules/profiles/index.js";
import { RatingModule } from "./modules/rating/index.js";
import { SettingsModule } from "./modules/settings/index.js";
import { TournamentsModule } from "./modules/tournaments/index.js";
import { VenuesModule } from "./modules/venues/index.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnv, true>) => {
        const override = config.get("THROTTLE_OVERRIDE_HIGH", { infer: true });
        const appEnv = config.get("APP_ENV", { infer: true });
        const high = Boolean(override) && (appEnv === "staging" || appEnv === "local");
        return {
          throttlers: [
            {
              name: "default",
              ttl: 60_000,
              // Default 120/min/IP; staging load windows raise for k6 (DEF-001).
              limit: high ? 10_000 : 120,
            },
          ],
          // One trusted hop (Caddy). Without this every member shares one bucket.
          getTracker: ((req) => {
            const forwarded = (
              req as { headers?: { [key: string]: string | string[] | undefined } }
            ).headers?.["x-forwarded-for"];
            if (typeof forwarded === "string" && forwarded.length > 0) {
              const parts = forwarded.split(",").map((part) => part.trim());
              const client = parts[0];
              if (client) return client;
            }
            return (req as { ip?: string }).ip ?? "unknown";
          }) satisfies ThrottlerGetTrackerFunction,
        };
      },
    }),
    DbModule,
    ValkeyModule,
    ObservabilityModule,
    HealthModule,
    AuthModule,
    AuthorizationModule.forRoot({ isGlobal: true }),
    AccessModule,
    InvitesModule,
    ApplicationsModule,
    MembershipModule,
    ProfilesModule,
    VenuesModule,
    FilesModule,
    EventsModule,
    HomeModule,
    TournamentsModule,
    RatingModule,
    NotificationsModule,
    ContentModule,
    LeadsModule,
    AuditModule,
    SettingsModule,
    AdminModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_FILTER,
      useClass: GlitchtipExceptionFilter,
    },
  ],
})
export class AppApiModule {}
