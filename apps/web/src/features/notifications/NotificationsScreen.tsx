import { useEffect, useState } from "react";
import { t, formatDateTime } from "@lcc/i18n";
import type { NotificationItem } from "@lcc/contracts";
import { AppHeader, BrandMark, Button, EmptyState } from "@lcc/ui";
import {
  enableWebPush,
  isPwaStandalone,
  isPushSupported,
} from "../../platform/pwa/push.js";
import { InstallPrompt } from "../auth/InstallPrompt.js";
import { fetchMyProfile } from "../profile/api.js";
import { listNotifications, markNotificationsRead } from "./api.js";
import { inboxPushBannerKind } from "./push-banner.js";

export type NotificationNav =
  | { kind: "application" }
  | { kind: "event"; eventId: string }
  | { kind: "announcement"; announcementId: string };

export function NotificationsScreen({
  onBack,
  onNavigate,
}: {
  onBack: () => void;
  onNavigate: (target: NotificationNav) => void;
}) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pushOn, setPushOn] = useState(false);
  const [webPushPref, setWebPushPref] = useState(true);
  const [pushToast, setPushToast] = useState<string | null>(null);
  const [showInstall, setShowInstall] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    const res = await listNotifications();
    setLoading(false);
    if (!res.ok) {
      setError(res.network ? t("states.offlineBody") : t("inbox.loadError"));
      return;
    }
    setItems(res.data.items);
    setUnreadCount(res.data.unreadCount);
  }

  useEffect(() => {
    void load();
    void fetchMyProfile().then((res) => {
      if (res.ok) setWebPushPref(res.data.notificationPrefs.webPush !== false);
    });
    if (isPushSupported()) {
      void navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => setPushOn(Boolean(sub)))
        .catch(() => setPushOn(false));
    }
  }, []);

  async function onOpen(item: NotificationItem) {
    if (!item.readAt) {
      await markNotificationsRead([item.id]);
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, readAt: new Date().toISOString() } : row,
        ),
      );
      setUnreadCount((n) => Math.max(0, n - 1));
    }
    if (item.link?.kind === "application") {
      onNavigate({ kind: "application" });
      return;
    }
    if (item.link?.kind === "event" && item.link.eventId) {
      onNavigate({ kind: "event", eventId: item.link.eventId });
      return;
    }
    if (item.link?.kind === "announcement" && item.link.announcementId) {
      onNavigate({
        kind: "announcement",
        announcementId: item.link.announcementId,
      });
    }
  }

  async function onMarkAll() {
    const res = await markNotificationsRead();
    if (!res.ok) {
      setError(t("inbox.loadError"));
      return;
    }
    void load();
  }

  async function onEnablePush() {
    if (!isPwaStandalone()) {
      setShowInstall(true);
      return;
    }
    const res = await enableWebPush();
    if (res.ok) {
      setPushOn(true);
      setPushToast(t("inbox.pushBannerDone"));
      return;
    }
    if (res.reason === "denied") {
      setPushToast(t("notificationPrefs.webPushDenied"));
      return;
    }
    if (res.reason === "not_standalone") {
      setShowInstall(true);
      return;
    }
    setPushToast(t("notificationPrefs.webPushError"));
  }

  const iosLike =
    typeof navigator !== "undefined" &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
  const bannerKind = inboxPushBannerKind({
    webPushPref,
    pushSupported: isPushSupported(),
    standalone: isPwaStandalone(),
    pushSubscribed: pushOn,
    iosLike,
  });

  if (showInstall) {
    return <InstallPrompt rememberSkip={false} onDone={() => setShowInstall(false)} />;
  }

  return (
    <div className="app-shell">
      <AppHeader title={t("inbox.title")} onBack={onBack} />

      {bannerKind !== "hidden" ? (
        <button
          type="button"
          className="inbox-push-banner"
          onClick={() =>
            bannerKind === "install" ? setShowInstall(true) : void onEnablePush()
          }
        >
          <BrandMark showWordmark={false} />
          <span className="inbox-push-banner__text">
            <strong>
              {bannerKind === "install"
                ? t("inbox.pushBannerInstallTitle")
                : t("inbox.pushBannerTitle")}
            </strong>
            <span className="muted">
              {bannerKind === "install"
                ? t("inbox.pushBannerInstallBody")
                : t("inbox.pushBannerBody")}
            </span>
          </span>
          <span className="inbox-push-banner__cta" aria-hidden>
            ›
          </span>
        </button>
      ) : null}

      {pushToast ? <p className="muted">{pushToast}</p> : null}

      {unreadCount > 0 ? (
        <div className="inbox-toolbar">
          <p className="muted">{t("inbox.unread", { count: unreadCount })}</p>
          <Button type="button" variant="ghost" onClick={() => void onMarkAll()}>
            {t("inbox.markAll")}
          </Button>
        </div>
      ) : null}

      {loading ? <p className="muted">{t("a11y.loading")}</p> : null}
      {error ? <EmptyState title={t("states.errorTitle")} body={error} /> : null}

      {!loading && !error && items.length === 0 ? (
        <div className="inbox-empty">
          <div className="inbox-empty__mark">
            <BrandMark showWordmark={false} />
          </div>
          <EmptyState title={t("inbox.emptyTitle")} body={t("inbox.emptyBody")} />
        </div>
      ) : null}

      {!loading && items.length > 0 ? (
        <ul className="inbox-list">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={`home-card inbox-item${item.readAt ? "" : " inbox-item--unread"}`}
                onClick={() => void onOpen(item)}
              >
                <strong>
                  {!item.readAt ? (
                    <span className="inbox-item__dot" aria-hidden />
                  ) : null}
                  {item.title}
                </strong>
                <span className="muted">{item.body}</span>
                <span className="inbox-item__time muted">
                  {formatDateTime(item.createdAt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
