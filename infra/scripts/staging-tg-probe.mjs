const t = process.env.TELEGRAM_BOT_TOKEN || "";
const clean = t.trim();
const origin = process.env.APP_ORIGIN || "";

const meta = {
  len: t.length,
  trimmedLen: clean.length,
  hasWs: t !== clean,
  botIdPrefix: t.split(":")[0] || null,
  appOrigin: origin,
};

const getMe = await fetch(`https://api.telegram.org/bot${clean}/getMe`).then((r) =>
  r.json(),
);

const menuBefore = await fetch(
  `https://api.telegram.org/bot${clean}/getChatMenuButton`,
).then((r) => r.json());

const shortText = "Открыть";
const setMenu = await fetch(`https://api.telegram.org/bot${clean}/setChatMenuButton`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    menu_button: {
      type: "web_app",
      text: shortText,
      web_app: { url: origin },
    },
  }),
}).then((r) => r.json());

const menuAfter = await fetch(
  `https://api.telegram.org/bot${clean}/getChatMenuButton`,
).then((r) => r.json());

const longTextProbe = await fetch(
  `https://api.telegram.org/bot${clean}/setChatMenuButton`,
  {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      menu_button: {
        type: "web_app",
        text: "Открыть приложение",
        web_app: { url: origin },
      },
    }),
  },
).then((r) => r.json());

// restore short text after probing long label
await fetch(`https://api.telegram.org/bot${clean}/setChatMenuButton`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    menu_button: {
      type: "web_app",
      text: shortText,
      web_app: { url: origin },
    },
  }),
});

console.log(
  JSON.stringify(
    {
      meta,
      getMe: {
        ok: getMe.ok,
        username: getMe.result?.username,
        id: getMe.result?.id,
        description: getMe.description,
      },
      menuBefore,
      setMenuShort: setMenu,
      longTextProbe,
      menuAfter,
    },
    null,
    2,
  ),
);
