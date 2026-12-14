const t = process.env.TELEGRAM_BOT_TOKEN;
if (!t) {
  console.error("no token");
  process.exit(1);
}

const appOrigin = (process.env.APP_ORIGIN || "https://app.lawyerchess.com").replace(
  /\/$/,
  "",
);

async function call(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${t}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return r.json();
}

const before = await call("getChatMenuButton");
console.log(
  JSON.stringify({
    before: {
      ok: before.ok,
      type: before.result?.type,
      text: before.result?.text,
      url: before.result?.web_app?.url,
    },
  }),
);

// Reset then set with trailing slash stripped (Telegram is picky).
const clear = await call("setChatMenuButton", {
  menu_button: { type: "default" },
});
console.log(
  JSON.stringify({ clear: { ok: clear.ok, description: clear.description } }),
);

const set = await call("setChatMenuButton", {
  menu_button: {
    type: "web_app",
    text: "Открыть",
    web_app: { url: `${appOrigin}/` },
  },
});
console.log(
  JSON.stringify({
    set: { ok: set.ok, description: set.description, url: `${appOrigin}/` },
  }),
);

const after = await call("getChatMenuButton");
console.log(
  JSON.stringify({
    after: {
      ok: after.ok,
      type: after.result?.type,
      text: after.result?.text,
      url: after.result?.web_app?.url,
    },
  }),
);

const me = await call("getMe");
console.log(
  JSON.stringify({
    me: {
      ok: me.ok,
      username: me.result?.username,
      canJoin: me.result?.can_join_groups,
    },
  }),
);
