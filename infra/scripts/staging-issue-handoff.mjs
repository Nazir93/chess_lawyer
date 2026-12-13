/**
 * Issue a one-time PWA handoff URL for a telegram id (run inside api container).
 * Usage: node staging-issue-handoff.mjs [telegramId]
 */
import { createHmac } from "node:crypto";

const telegramId = Number(
  process.argv[2] || process.env.HANDOFF_TELEGRAM_ID || "7696243552",
);
const bot = process.env.TELEGRAM_BOT_TOKEN;
const origin = (process.env.APP_ORIGIN || "https://app.lawyerchess.com").replace(
  /\/$/,
  "",
);
if (!bot) {
  console.error("TELEGRAM_BOT_TOKEN missing");
  process.exit(1);
}
if (!Number.isFinite(telegramId) || telegramId <= 0) {
  console.error("bad telegram id");
  process.exit(1);
}

const ttlMs = 15 * 60 * 1000;
const exp = Date.now() + ttlMs;
const payload = `${telegramId}.${exp}`;
const mac = createHmac("sha256", bot).update(payload).digest("base64url");
const token = `${payload}.${mac}`;
const url = `${origin}/?handoff=${encodeURIComponent(token)}`;
console.log(url);
