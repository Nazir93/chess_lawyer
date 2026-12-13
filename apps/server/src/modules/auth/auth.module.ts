import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { AuthenticationModule } from "@nestjs/authentication";
import type { AppEnv } from "../../env.js";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { SettingsModule } from "../settings/index.js";
import "./auth-types.js";
import { AdminAuthService } from "./application/admin-auth.service.js";
import { DemoUsersService } from "./application/demo-users.service.js";
import { MiniAppAuthService } from "./application/miniapp-auth.service.js";
import { AdminAuthController } from "./http/admin-auth.controller.js";
import { DevSessionController } from "./http/dev-session.controller.js";
import { MiniAppAuthController } from "./http/miniapp-auth.controller.js";
import { AdminCredentialsStore } from "./infra/admin-credentials.store.js";
import { AdminMfaStore } from "./infra/admin-mfa.store.js";
import { AdminTokenStore } from "./infra/admin-token.store.js";
import { InitDataReplayStore } from "./infra/initdata-replay.store.js";
import { PostgresSessionStore } from "./infra/postgres-session.store.js";
import { SessionAuthProvider } from "./infra/session-auth.provider.js";
import { TelegramUpdatesStore } from "./infra/telegram-updates.store.js";
import { UsersLookupStore } from "./infra/users-lookup.store.js";

@Module({
  imports: [
    AccessModule,
    SettingsModule,
    AuditModule,
    ConfigModule,
    AuthenticationModule.forRootAsync({
      isGlobal: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnv, true>) => {
        const adminOrigin = config.get("ADMIN_ORIGIN", { infer: true });
        const appOrigin = config.get("APP_ORIGIN", { infer: true });
        const secure = Boolean(config.get("SESSION_COOKIE_SECURE", { infer: true }));
        return {
          refreshToken: false as const,
          allowInMemoryStorage: false,
          session: {
            cookieName: secure ? "__Host-lcc_app" : "lcc_app",
            absoluteTtl: "30d",
            idleTtl: "30d",
            touchInterval: "1m",
            trustedOrigins: [adminOrigin, appOrigin].filter(Boolean),
            cookie: {
              secure,
              sameSite: "lax" as const,
              path: "/",
            },
          },
        };
      },
    }),
  ],
  controllers: [DevSessionController, MiniAppAuthController, AdminAuthController],
  providers: [
    PostgresSessionStore,
    SessionAuthProvider,
    InitDataReplayStore,
    MiniAppAuthService,
    DemoUsersService,
    AdminTokenStore,
    AdminMfaStore,
    AdminCredentialsStore,
    AdminAuthService,
    TelegramUpdatesStore,
    UsersLookupStore,
  ],
  exports: [
    AuthenticationModule,
    MiniAppAuthService,
    DemoUsersService,
    AdminAuthService,
    TelegramUpdatesStore,
    UsersLookupStore,
  ],
})
export class AuthModule {}
