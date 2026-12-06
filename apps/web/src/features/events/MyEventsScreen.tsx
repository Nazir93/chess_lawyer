import { useEffect, useState } from "react";
import { t, formatDateTime, type MessageKey } from "@lcc/i18n";
import type { MyEventItem } from "@lcc/contracts";
import { AppHeader, EmptyState, EventCard, EventCardPast } from "@lcc/ui";
import { coverFromFileId } from "./api.js";
import { listMyEvents } from "./my-events-api.js";
import { toCardResultsTop } from "./past-results-top.js";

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
  onOpenEvent,
}: {
  onBack: () => void;
  onBell?: () => void;
  unreadCount?: number;
  initialTab?: Tab;
  onOpenEvent?: (eventId: string) => void;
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

      <div className="tabs" role="tablist" aria-label={t("myEvents.title")}>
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
            role="tab"
            aria-selected={tab === key}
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
      ) : tab === "past" ? (
        <ul className="event-list">
          {items.map((item) => (
            <li key={item.registration.id}>
              <EventCardPast
                title={item.event.title}
                placeLine={item.event.venueName ?? ""}
                dateLine={formatDateTime(item.event.startAt)}
                coverUrl={coverFromFileId(item.event.coverFileId) ?? undefined}
                hostName={
                  item.event.hostName
                    ? t("events.organizerLabel", { name: item.event.hostName })
                    : undefined
                }
                resultsTop={toCardResultsTop(item.event.resultsTop)}
                ctaLabel={onOpenEvent ? t("events.openDetail") : undefined}
                onCta={onOpenEvent ? () => onOpenEvent(item.event.id) : undefined}
              />
              <p className="muted event-list__status">
                {t(STATUS_KEYS[item.registration.status])}
                {item.registration.checkedInAt ? ` · ${t("myEvents.checkedIn")}` : ""}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="event-list">
          {items.map((item) => (
            <li key={item.registration.id}>
              <EventCard
                title={item.event.title}
                placeLine={item.event.venueName ?? ""}
                dateLine={formatDateTime(item.event.startAt)}
                coverUrl={coverFromFileId(item.event.coverFileId) ?? undefined}
                hostName={
                  item.event.hostName
                    ? t("events.organizerLabel", { name: item.event.hostName })
                    : undefined
                }
                ctaLabel={onOpenEvent ? t("events.openDetail") : undefined}
                onCta={onOpenEvent ? () => onOpenEvent(item.event.id) : undefined}
              />
              <p className="muted event-list__status">
                {t(STATUS_KEYS[item.registration.status])}
                {item.registration.waitlistPosition
                  ? ` · #${item.registration.waitlistPosition}`
                  : ""}
                {item.registration.checkedInAt ? ` · ${t("myEvents.checkedIn")}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
