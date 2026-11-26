import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  OnModuleInit,
  Post,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Public, SignInService } from "@nestjs/authentication";
import { Inject } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { AppEnv } from "../../../env.js";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { users } from "../../../db/schema/auth.js";
import { newId } from "../../../db/uuid.js";

const bodySchema = z.object({
  telegramId: z.number().int().positive(),
  client: z.enum(["miniapp", "pwa", "admin"]).default("miniapp"),
});

@Controller("v1/dev")
export class DevSessionController implements OnModuleInit {
  private enabled = false;

  constructor(
    private readonly config: ConfigService<AppEnv, true>,
    private readonly signIn: SignInService,
    @Inject(DB) private readonly db: AppDatabase,
  ) {}

  onModuleInit() {
    const appEnv = this.config.get("APP_ENV", { infer: true });
    const issuer = this.config.get("DEV_SESSION_ISSUER", { infer: true });
    if (appEnv === "production" && issuer) {
      throw new ServiceUnavailableException(
        "DEV_SESSION_ISSUER must not be enabled in production",
      );
    }
    this.enabled = appEnv !== "production" && issuer;
  }

  @Public()
  @Post("sessions")
  @HttpCode(200)
  async issue(@Body() raw: unknown) {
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
    await this.signIn.signIn(userId, {
      method: "password",
      metadata: { client: body.client },
    });
    return { userId, client: body.client };
  }
}
