import { useEffect, useState } from "react";
import { t, formatDateTime } from "@lcc/i18n";
import type { NotificationItem } from "@lcc/contracts";
import { Button, EmptyState } from "@lcc/ui";
import { listNotifications, markNotificationsRead } from "./api.js";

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

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <button type="button" className="icon-btn" onClick={onBack}>
            {t("actions.back")}
          </button>
          <h1>{t("inbox.title")}</h1>
          {unreadCount > 0 ? (
            <p className="muted">{t("inbox.unread", { count: unreadCount })}</p>
          ) : null}
        </div>
        {unreadCount > 0 ? (
          <button type="button" onClick={() => void onMarkAll()}>
            {t("inbox.markAll")}
          </button>
        ) : null}
      </header>

      {loading ? <p className="muted">{t("a11y.loading")}</p> : null}
      {error ? <p className="error">{error}</p> : null}

      {!loading && items.length === 0 ? (
        <EmptyState title={t("inbox.emptyTitle")} body={t("inbox.emptyBody")} />
      ) : (
        <ul className="event-list">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="home-next-event"
                onClick={() => void onOpen(item)}
              >
                <strong>
                  {!item.readAt ? "● " : ""}
                  {item.title}
                </strong>
                <span className="muted">{item.body}</span>
                <span className="muted">{formatDateTime(item.createdAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p>
        <Button type="button" onClick={onBack}>
          {t("actions.back")}
        </Button>
      </p>
    </div>
  );
}
