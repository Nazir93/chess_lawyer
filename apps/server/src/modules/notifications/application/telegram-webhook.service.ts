import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { formatDateTime } from "@lcc/i18n";
import type { AppEnv } from "../../../env.js";
import { PrincipalLoader } from "../../access/index.js";
import {
  MiniAppAuthService,
  TelegramUpdatesStore,
  UsersLookupStore,
} from "../../auth/index.js";
import { EventsService } from "../../events/index.js";
import {
  helpMessage,
  startEventCard,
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
    private readonly miniAppAuth: MiniAppAuthService,
    private readonly events: EventsService,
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
      // Handoff links are account credentials: never post them in groups.
      if (message.chat.type !== "private") return;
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
    const handoffUrl = this.miniAppAuth.issueHandoffUrl(telegramId);

    if (!userId) {
      const copy = startMessage({ base: "visitor", applicationStatus: null });
      await this.bot.sendMessage({
        chatId,
        text: `${copy.text}\n\nЕсли Mini App не входит — нажмите «Войти по ссылке».`,
        replyMarkup: copy.withAppButton
          ? startKeyboard(appOrigin, handoffUrl)
          : undefined,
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
      text: `${copy.text}\n\nЕсли Mini App не входит — нажмите «Войти по ссылке».`,
      replyMarkup: copy.withAppButton
        ? startKeyboard(appOrigin, handoffUrl)
        : undefined,
    });

    // Ref 02: members get a second message with nearest upcoming (text card; no Vibe media/fee).
    if (principal.base === "member") {
      await this.replyNextEventCard(chatId, userId);
    }
  }

  private async replyNextEventCard(chatId: number, userId: string): Promise<void> {
    try {
      const upcoming = await this.events.listUpcomingSummaries(userId);
      const next = upcoming[0];
      if (!next) return;
      await this.bot.sendMessage({
        chatId,
        text: startEventCard({
          title: next.title,
          whenLabel: formatDateTime(next.startAt),
          regulation: next.regulation,
        }),
      });
    } catch {
      // Start reply already sent; skip card on events failure.
    }
  }
}

function startKeyboard(appOrigin: string, handoffUrl: string | null) {
  const rows: Array<Array<Record<string, unknown>>> = [];
  if (handoffUrl) {
    rows.push([{ text: "Войти по ссылке", url: handoffUrl }]);
  }
  rows.push([{ text: "Открыть Mini App", web_app: { url: appOrigin } }]);
  return { inline_keyboard: rows };
}
