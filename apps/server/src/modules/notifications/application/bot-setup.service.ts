import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "../../../env.js";
import { TelegramBotClient } from "../infra/telegram-bot.client.js";

@Injectable()
export class BotSetupService implements OnModuleInit {
  private readonly log = new Logger(BotSetupService.name);

  constructor(
    private readonly bot: TelegramBotClient,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  async onModuleInit(): Promise<void> {
    const role = this.config.get("ROLE", { infer: true });
    if (role !== "api") return;

    const token = this.config.get("TELEGRAM_BOT_TOKEN", { infer: true });
    if (!token) {
      this.log.log("Bot setup skipped: TELEGRAM_BOT_TOKEN empty");
      return;
    }

    const appOrigin = this.config.get("APP_ORIGIN", { infer: true });
    const menu = await this.bot.setChatMenuButton(appOrigin);
    if (menu.ok) {
      this.log.log(`Telegram menu button → ${appOrigin.replace(/\/$/, "")}`);
    } else {
      this.log.warn(
        `Telegram setChatMenuButton failed: ${menu.description ?? "unknown"}`,
      );
    }
    await this.bot.setMyDescription(
      "Закрытый шахматный клуб юристов Москвы. Вступление только по приглашению администрации.",
    );
    await this.bot.setMyShortDescription("Закрытый клуб. Вход по приглашению.");

    const webhookUrl = this.config.get("TELEGRAM_WEBHOOK_URL", { infer: true });
    const secret = this.config.get("TELEGRAM_WEBHOOK_SECRET", { infer: true });
    if (!webhookUrl || !secret) {
      this.log.log("Bot webhook setup skipped: TELEGRAM_WEBHOOK_URL or SECRET empty");
      return;
    }
    const result = await this.bot.setWebhook(webhookUrl, secret);
    if (result.ok) this.log.log("Telegram webhook configured");
    else {
      this.log.warn(`Telegram setWebhook failed: ${result.description ?? "unknown"}`);
    }
  }
}
