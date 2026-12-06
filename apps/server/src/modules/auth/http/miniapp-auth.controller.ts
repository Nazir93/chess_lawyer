import {
  Body,
  Controller,
  HttpCode,
  Post,
  UnauthorizedException,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser, Public } from "@nestjs/authentication";
import { BotHandoffAuthBodySchema } from "@lcc/contracts";
import { z } from "zod";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { MiniAppAuthService } from "../application/miniapp-auth.service.js";

const miniappBodySchema = z.object({
  initData: z.string().min(1).max(4096),
});

const loginBodySchema = z.object({
  id: z.union([z.number(), z.string()]),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  username: z.string().optional(),
  photo_url: z.string().optional(),
  auth_date: z.union([z.number(), z.string()]),
  hash: z.string().min(1),
});

@Controller("v1/auth")
export class MiniAppAuthController {
  constructor(private readonly auth: MiniAppAuthService) {}

  @Public()
  @Post("telegram/miniapp")
  @HttpCode(200)
  async miniapp(@Body() raw: unknown) {
    const parsed = miniappBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new UnauthorizedException({
        code: "initdata_invalid",
        message: "Invalid Telegram data",
      });
    }
    return this.auth.authenticate(parsed.data.initData);
  }

  @Public()
  @Post("telegram/login")
  @HttpCode(200)
  async login(@Body() raw: unknown) {
    const parsed = loginBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new UnauthorizedException({
        code: "login_invalid",
        message: "Invalid Telegram login data",
      });
    }
    return this.auth.authenticateLogin(parsed.data);
  }

  @Public()
  @Post("telegram/handoff")
  @HttpCode(200)
  async handoff(@Body() raw: unknown) {
    const parsed = BotHandoffAuthBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new UnauthorizedException({
        code: "handoff_invalid",
        message: "Invalid login link",
      });
    }
    return this.auth.authenticateHandoff(parsed.data.token);
  }

  @Post("logout")
  @HttpCode(204)
  @Can(MatrixPolicy, "welcome")
  async logout(@CurrentUser() user: AuthUser) {
    await this.auth.logout(user.id, user.client);
  }
}
