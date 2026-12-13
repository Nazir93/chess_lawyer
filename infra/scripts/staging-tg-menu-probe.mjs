const t = process.env.TELEGRAM_BOT_TOKEN;
if (!t) {
  console.error("no token");
  process.exit(1);
}
const r = await fetch(`https://api.telegram.org/bot${t}/getChatMenuButton`);
const j = await r.json();
const menu = j.result || {};
console.log(
  JSON.stringify(
    {
      ok: j.ok,
      type: menu.type,
      text: menu.text,
      url: menu.web_app?.url ?? null,
    },
    null,
    0,
  ),
);
