import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  Inject,
  OnModuleInit,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Public, SessionService, SignInService } from "@nestjs/authentication";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { AppEnv } from "../../../env.js";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { users } from "../../../db/schema/auth.js";
import { newId } from "../../../db/uuid.js";
import { PrincipalLoader } from "../../access/index.js";
import { SettingsService } from "../../settings/index.js";
import { principalCanAccessAdminClient } from "../domain/admin-role.js";
import { serializeAdminSessionCookie } from "../infra/admin-cookie.js";

const bodySchema = z.object({
  telegramId: z.number().int().positive(),
  client: z.enum(["miniapp", "pwa", "admin"]).default("miniapp"),
});

type ResWithHeader = {
  appendHeader?: (name: string, value: string) => void;
  setHeader?: (name: string, value: string) => void;
};

function appendSetCookie(res: ResWithHeader, cookie: string): void {
  if (typeof res.appendHeader === "function") {
    res.appendHeader("Set-Cookie", cookie);
    return;
  }
  res.setHeader?.("Set-Cookie", cookie);
}

@Controller("v1/dev")
export class DevSessionController implements OnModuleInit {
  private enabled = false;

  constructor(
    private readonly config: ConfigService<AppEnv, true>,
    private readonly signIn: SignInService,
    private readonly sessions: SessionService,
    private readonly principals: PrincipalLoader,
    private readonly settings: SettingsService,
    @Inject(DB) private readonly db: AppDatabase,
  ) {}

  onModuleInit() {
    const appEnv = this.config.get("APP_ENV", { infer: true });
    const issuer = this.config.get("DEV_SESSION_ISSUER", { infer: true });
    // Local only: staging/production use Telegram Login (spec 0033 AC-6).
    this.enabled = appEnv === "local" && Boolean(issuer);
    if (issuer && appEnv !== "local") {
      throw new Error(
        "DEV_SESSION_ISSUER is allowed only when APP_ENV=local (refusing boot)",
      );
    }
  }

  @Public()
  @Post("sessions")
  @HttpCode(200)
  async issue(
    @Body() raw: unknown,
    @Res({ passthrough: true }) res: ResWithHeader,
    // keep Req available for Nest cookie plumbing on SignIn path
    @Req() _req: unknown,
  ) {
    if (!this.enabled) {
      throw new ForbiddenException("Dev session issuer disabled");
    }
    const body = bodySchema.parse(raw);
    let userId: string;
    const existing = await this.db
      .select()
      .from(users)
      .where(eq(users.telegramId, body.telegramId))
      .limit(1);
    if (existing[0]) {
      userId = existing[0].id;
    } else {
      userId = newId();
      await this.db.insert(users).values({
        id: userId,
        telegramId: body.telegramId,
        status: "active",
      });
    }

    if (body.client === "admin") {
      const principal = await this.principals.loadByUserId(userId);
      if (!principalCanAccessAdminClient(principal)) {
        throw new ForbiddenException("Not an admin or organizer");
      }
      const br06 = (await this.settings.getBusinessRule("BR06")) as {
        absoluteHours: number;
        idleMinutes: number;
      };
      const absoluteMs = br06.absoluteHours * 3600 * 1000;
      const issued = await this.sessions.create(userId, {
        mfa: "verified",
        metadata: {
          client: "admin",
          absoluteHours: br06.absoluteHours,
          idleMinutes: br06.idleMinutes,
        },
      });
      const secure = Boolean(this.config.get("SESSION_COOKIE_SECURE", { infer: true }));
      appendSetCookie(
        res,
        serializeAdminSessionCookie(
          issued.token,
          Math.round(absoluteMs / 1000),
          secure,
        ),
      );
      return { userId, client: body.client };
    }

    await this.signIn.signIn(userId, {
      method: "password",
      metadata: { client: body.client },
    });
    return { userId, client: body.client };
  }
}
