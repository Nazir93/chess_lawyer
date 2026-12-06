import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  UnauthorizedException,
} from "@nestjs/common";
import { Public } from "@nestjs/authentication";
import { ConfigService } from "@nestjs/config";
import { timingSafeEqual } from "node:crypto";
import type { AppEnv } from "../../../env.js";
import { TelegramWebhookService } from "../application/telegram-webhook.service.js";

@Controller("v1/telegram")
export class TelegramWebhookController {
  constructor(
    private readonly webhook: TelegramWebhookService,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  @Post("webhook")
  @Public()
  @HttpCode(200)
  async receive(
    @Headers("x-telegram-bot-api-secret-token") secretHeader: string | undefined,
    @Body() body: unknown,
  ) {
    const expected = this.config.get("TELEGRAM_WEBHOOK_SECRET", { infer: true }) || "";
    if (!expected || !secretHeader || !safeEqual(secretHeader, expected)) {
      throw new UnauthorizedException({
        code: "webhook_unauthorized",
        message: "Invalid webhook secret",
      });
    }
    await this.webhook.handleUpdate(body);
    return { ok: true };
  }
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}
