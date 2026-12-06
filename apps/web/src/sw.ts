/// <reference lib="webworker" />
import { clientsClaim } from "workbox-core";
import { cleanupOutdatedCaches, precacheAndRoute } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";

declare let self: ServiceWorkerGlobalScope;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
void self.skipWaiting();
clientsClaim();

// Network-first shell: avoid sticky precached index.html in Telegram WebViews.
registerRoute(
  new NavigationRoute(
    async ({ request }) => {
      try {
        const fresh = await fetch(request);
        if (fresh.ok) return fresh;
      } catch {
        /* fall through to precache */
      }
      const cached = await caches.match("/index.html", {
        ignoreSearch: true,
      });
      if (cached) return cached;
      return fetch(request);
    },
    {
      denylist: [/^\/v1\//, /^\/live$/, /^\/ready$/],
    },
  ),
);

self.addEventListener("push", (event) => {
  let title = "Lawyer Chess Club";
  let body = "Новое уведомление клуба";
  let url = "/";
  try {
    const data = event.data?.json() as {
      title?: string;
      body?: string;
      url?: string;
    };
    if (data?.title) title = data.title;
    if (data?.body) body = data.body;
    if (data?.url) url = data.url;
  } catch {
    const text = event.data?.text();
    if (text) body = text;
  }
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      data: { url },
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const raw =
    event.notification.data &&
    typeof event.notification.data === "object" &&
    "url" in event.notification.data
      ? String((event.notification.data as { url?: string }).url ?? "/")
      : "/";
  const target = raw.startsWith("/") ? raw : "/";
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of all) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client) {
            await (client as WindowClient).navigate(target);
          }
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
