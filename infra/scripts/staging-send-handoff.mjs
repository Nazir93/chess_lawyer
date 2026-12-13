/**
 * Staging helper: DM a fresh handoff login link to a telegram user via the bot.
 * Usage inside api container:
 *   HAND_OFF_TG=7696243552 node /tmp/staging-send-handoff.mjs
 */
import { createHmac } from "node:crypto";

const botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
const appOrigin = (process.env.APP_ORIGIN || "").replace(/\/$/, "");
const telegramId = Number(process.env.HAND_OFF_TG || "7696243552");

if (!botToken || !appOrigin || !Number.isSafeInteger(telegramId) || telegramId <= 0) {
  console.error("missing TELEGRAM_BOT_TOKEN / APP_ORIGIN / HAND_OFF_TG");
  process.exit(1);
}

const exp = Date.now() + 10 * 60 * 1000;
const body = `${telegramId}.${exp}`;
const mac = createHmac("sha256", botToken).update(body).digest("base64url");
const token = `${body}.${mac}`;
const url = `${appOrigin}/?handoff=${encodeURIComponent(token)}`;

const text =
  "Временный вход на staging (10 минут).\n\n" +
  "1) Нажмите кнопку ниже\n" +
  "2) Если Mini App снова ругается на initData — откройте эту же ссылку через кнопку «Открыть в браузере» внутри Telegram\n\n" +
  url;

const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    chat_id: telegramId,
    text,
    reply_markup: {
      inline_keyboard: [
        [{ text: "Войти по ссылке", url }],
        [{ text: "Открыть Mini App", web_app: { url: appOrigin } }],
      ],
    },
  }),
}).then((r) => r.json());

console.log(
  JSON.stringify(
    {
      ok: res.ok,
      description: res.description,
      chatId: telegramId,
      urlHost: new URL(url).host,
      expIso: new Date(exp).toISOString(),
    },
    null,
    2,
  ),
);
if (!res.ok) process.exit(1);
