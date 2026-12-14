const t = process.env.TELEGRAM_BOT_TOKEN;
if (!t) {
  console.error("no token");
  process.exit(1);
}

const appOrigin = (process.env.APP_ORIGIN || "https://app.lawyerchess.com").replace(
  /\/$/,
  "",
);
const webhookUrl =
  process.env.TELEGRAM_WEBHOOK_URL || `${appOrigin}/v1/telegram/webhook`;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET || "";

async function call(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${t}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return r.json();
}

const menu = await call("setChatMenuButton", {
  menu_button: {
    type: "web_app",
    text: "Открыть",
    web_app: { url: appOrigin },
  },
});
console.log(
  JSON.stringify({
    menu: { ok: menu.ok, description: menu.description ?? null },
  }),
);

const whBody = { url: webhookUrl };
if (secret) whBody.secret_token = secret;
const wh = await call("setWebhook", whBody);
console.log(
  JSON.stringify({
    webhook: { ok: wh.ok, description: wh.description ?? null, url: webhookUrl },
  }),
);

const info = await call("getWebhookInfo", {});
console.log(
  JSON.stringify({
    webhookInfo: {
      ok: info.ok,
      url: info.result?.url ?? null,
      pending: info.result?.pending_update_count ?? null,
    },
  }),
);

const getMenu = await call("getChatMenuButton", {});
console.log(
  JSON.stringify({
    menuNow: {
      ok: getMenu.ok,
      type: getMenu.result?.type ?? null,
      url: getMenu.result?.web_app?.url ?? null,
    },
  }),
);
