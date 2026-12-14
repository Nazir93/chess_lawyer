import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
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
    private readonly config: ConfigService<AppEnv, true>,
    private readonly events: EventsService,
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

    if (principal.base !== "member") return;

    try {
      const upcoming = await this.events.listUpcomingSummaries(userId);
      const next = upcoming[0];
      if (!next) return;
      const when = new Date(next.startAt).toLocaleString("ru-RU", {
        timeZone: "Europe/Moscow",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
      const caption = [
        next.title,
        next.venueName ? `📍 ${next.venueName}` : null,
        `🗓 ${when} (МСК)`,
        next.regulation || null,
      ]
        .filter(Boolean)
        .join("\n");
      const keyboard = {
        inline_keyboard: [[{ text: "Открыть вечер", web_app: { url: appOrigin } }]],
      };
      const publicFiles = this.config.get("PUBLIC_FILE_BASE_URL", {
        infer: true,
      });
      const photoUrl =
        publicFiles && next.coverFileId
          ? `${publicFiles.replace(/\/$/, "")}/${next.coverFileId}`
          : null;
      if (photoUrl) {
        await this.bot.sendPhoto({
          chatId,
          photoUrl,
          caption,
          replyMarkup: keyboard,
        });
      } else {
        await this.bot.sendMessage({
          chatId,
          text: `Ближайший вечер:\n${caption}`,
          replyMarkup: keyboard,
        });
      }
    } catch {
      /* start must not fail if calendar read fails */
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
