import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { t } from "@lcc/i18n";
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
    await this.bot.setMyName(t("bot.profileName"));
    await this.bot.setChatMenuButton(appOrigin, t("bot.openApp"));
    await this.bot.setMyDescription(t("bot.description"));
    await this.bot.setMyShortDescription(t("bot.shortDescription"));

    const webhookUrl = this.config.get("TELEGRAM_WEBHOOK_URL", { infer: true });
    const secret = this.config.get("TELEGRAM_WEBHOOK_SECRET", { infer: true });
    if (!webhookUrl || !secret) {
      this.log.log("Bot webhook setup skipped: TELEGRAM_WEBHOOK_URL or SECRET empty");
      return;
    }
    const result = await this.bot.setWebhook(webhookUrl, secret);
    if (result.ok) this.log.log("Telegram webhook configured");
  }
}
