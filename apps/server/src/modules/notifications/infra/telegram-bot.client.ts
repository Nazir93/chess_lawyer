import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "../../../env.js";

type TelegramApiResult = {
  ok: boolean;
  description?: string;
  error_code?: number;
  parameters?: { retry_after?: number };
  result?: unknown;
};

export type SendMessageInput = {
  chatId: number | string;
  text: string;
  replyMarkup?: Record<string, unknown>;
};

@Injectable()
export class TelegramBotClient {
  private readonly log = new Logger(TelegramBotClient.name);

  constructor(private readonly config: ConfigService<AppEnv, true>) {}

  private token(): string {
    return this.config.get("TELEGRAM_BOT_TOKEN", { infer: true }) || "";
  }

  private async call(
    method: string,
    body: Record<string, unknown>,
  ): Promise<TelegramApiResult> {
    const token = this.token();
    if (!token) {
      return { ok: false, description: "TELEGRAM_BOT_TOKEN missing" };
    }
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as TelegramApiResult;
      if (!json.ok) {
        this.log.warn(
          `Telegram ${method} failed code=${json.error_code ?? res.status} desc=${json.description ?? "n/a"}`,
        );
      }
      return json;
    } catch (error) {
      this.log.warn(
        `Telegram ${method} network error: ${error instanceof Error ? error.message : "unknown"}`,
      );
      return { ok: false, description: "network_error" };
    }
  }

  async sendMessage(input: SendMessageInput): Promise<TelegramApiResult> {
    return this.call("sendMessage", {
      chat_id: input.chatId,
      text: input.text,
      reply_markup: input.replyMarkup,
      disable_web_page_preview: true,
    });
  }

  /** Public HTTPS photo URL only (Telegram fetches it). Caption max ~1024. */
  async sendPhoto(input: {
    chatId: number | string;
    photoUrl: string;
    caption?: string;
    replyMarkup?: Record<string, unknown>;
  }): Promise<TelegramApiResult> {
    return this.call("sendPhoto", {
      chat_id: input.chatId,
      photo: input.photoUrl,
      caption: input.caption,
      reply_markup: input.replyMarkup,
    });
  }

  async setWebhook(url: string, secretToken: string): Promise<TelegramApiResult> {
    return this.call("setWebhook", {
      url,
      secret_token: secretToken,
      allowed_updates: ["message"],
      drop_pending_updates: false,
    });
  }

  async setChatMenuButton(appOrigin: string): Promise<TelegramApiResult> {
    // Menu button label max length in Bot API is short; full phrase lives in bot copy.
    return this.call("setChatMenuButton", {
      menu_button: {
        type: "web_app",
        text: "Открыть",
        web_app: { url: appOrigin.replace(/\/$/, "") },
      },
    });
  }

  async setMyDescription(description: string): Promise<TelegramApiResult> {
    return this.call("setMyDescription", { description });
  }

  async setMyShortDescription(shortDescription: string): Promise<TelegramApiResult> {
    return this.call("setMyShortDescription", { short_description: shortDescription });
  }

  /** Best-effort remove from club chat (Q14). Needs bot admin rights. */
  async banChatMember(input: {
    chatId: string;
    telegramUserId: number;
  }): Promise<TelegramApiResult> {
    return this.call("banChatMember", {
      chat_id: input.chatId,
      user_id: input.telegramUserId,
      revoke_messages: false,
    });
  }
}
