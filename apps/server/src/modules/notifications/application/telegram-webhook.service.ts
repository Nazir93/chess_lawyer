import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "../../../env.js";
import { PrincipalLoader } from "../../access/index.js";
import { TelegramUpdatesStore, UsersLookupStore } from "../../auth/index.js";
import {
  helpMessage,
  startMessage,
  type ApplicationStatusLabel,
} from "../domain/bot-copy.js";
import { TelegramBotClient } from "../infra/telegram-bot.client.js";

type TgUpdate = {
  update_id: number;
  message?: {
    message_id: number;
    text?: string;
    chat: { id: number; type: string };
    from?: { id: number; username?: string };
  };
};

@Injectable()
export class TelegramWebhookService {
  constructor(
    private readonly updates: TelegramUpdatesStore,
    private readonly users: UsersLookupStore,
    private readonly bot: TelegramBotClient,
    private readonly principals: PrincipalLoader,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  async handleUpdate(raw: unknown): Promise<void> {
    const update = raw as TgUpdate;
    if (!update || typeof update.update_id !== "number") return;

    const claimed = await this.updates.claim(update.update_id);
    if (!claimed) return;

    const message = update.message;
    if (!message?.text || !message.from?.id) return;

    const text = message.text.trim();
    const chatId = message.chat.id;
    const [cmd] = text.split(/\s+/);
    const command = (cmd ?? "").split("@")[0]?.toLowerCase() ?? "";

    if (command === "/start") {
      await this.replyStart(chatId, message.from.id);
      return;
    }
    if (command === "/help") {
      await this.bot.sendMessage({ chatId, text: helpMessage() });
    }
  }

  private async replyStart(chatId: number, telegramId: number): Promise<void> {
    const userId = await this.users.findIdByTelegramId(telegramId);
    const appOrigin = this.config.get("APP_ORIGIN", { infer: true });

    if (!userId) {
      const copy = startMessage({ base: "visitor", applicationStatus: null });
      await this.bot.sendMessage({
        chatId,
        text: copy.text,
        replyMarkup: copy.withAppButton ? webAppKeyboard(appOrigin) : undefined,
      });
      return;
    }

    const principal = await this.principals.loadByUserId(userId);
    const copy = startMessage({
      base: principal.base,
      applicationStatus: principal.applicationStatus as ApplicationStatusLabel,
    });
    await this.bot.sendMessage({
      chatId,
      text: copy.text,
      replyMarkup: copy.withAppButton ? webAppKeyboard(appOrigin) : undefined,
    });
  }
}

function webAppKeyboard(appOrigin: string) {
  return {
    inline_keyboard: [[{ text: "Открыть приложение", web_app: { url: appOrigin } }]],
  };
}
