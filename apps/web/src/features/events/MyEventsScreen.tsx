import { useEffect, useState } from "react";
import { t, formatDateTime, type MessageKey } from "@lcc/i18n";
import type { MyEventItem } from "@lcc/contracts";
import { AppHeader, Button, EmptyState } from "@lcc/ui";
import { listMyEvents } from "./my-events-api.js";

type Tab = "upcoming" | "waitlist" | "past";

const STATUS_KEYS: Record<MyEventItem["registration"]["status"], MessageKey> = {
  registered: "myEvents.status.registered",
  waitlisted: "myEvents.status.waitlisted",
  offered: "myEvents.status.offered",
  offer_expired: "myEvents.status.offer_expired",
  cancelled: "myEvents.status.cancelled",
  attended: "myEvents.status.attended",
  no_show: "myEvents.status.no_show",
};

export function MyEventsScreen({
  onBack,
  onBell,
  unreadCount = 0,
  initialTab = "upcoming",
}: {
  onBack: () => void;
  onBell?: () => void;
  unreadCount?: number;
  initialTab?: Tab;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [items, setItems] = useState<MyEventItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      const res = await listMyEvents(tab);
      setLoading(false);
      if (!res.ok) {
        setError(res.network ? t("states.offlineBody") : t("myEvents.loadError"));
        return;
      }
      setItems(res.data.items);
    })();
  }, [tab]);

  return (
    <div className="app-shell">
      <AppHeader
        title={t("myEvents.title")}
        onBack={onBack}
        onBell={onBell}
        unreadCount={unreadCount}
      />

      <div className="tabs">
        {(
          [
            ["upcoming", "myEvents.tabUpcoming"],
            ["waitlist", "myEvents.tabWaitlist"],
            ["past", "myEvents.tabPast"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {loading ? <p className="muted">{t("a11y.loading")}</p> : null}
      {error ? <p className="error">{error}</p> : null}

      {!loading && items.length === 0 ? (
        <EmptyState title={t("myEvents.emptyTitle")} body={t("myEvents.emptyBody")} />
      ) : (
        <ul className="event-list">
          {items.map((item) => (
            <li key={item.registration.id}>
              <strong>{item.event.title}</strong>
              <br />
              <span className="muted">
                {formatDateTime(item.event.startAt)}
                {item.event.venueName ? ` · ${item.event.venueName}` : ""}
              </span>
              <br />
              <span className="muted">
                {t(STATUS_KEYS[item.registration.status])}
                {item.registration.waitlistPosition
                  ? ` · #${item.registration.waitlistPosition}`
                  : ""}
                {item.registration.checkedInAt ? ` · ${t("myEvents.checkedIn")}` : ""}
              </span>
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
