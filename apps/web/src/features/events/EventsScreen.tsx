import { useEffect, useState } from "react";
import { t, formatDateTime, formatDuration } from "@lcc/i18n";
import type {
  EventDetail,
  EventListItem,
  TournamentStandingsResponse,
} from "@lcc/contracts";
import { Button, EmptyState } from "@lcc/ui";
import {
  acceptOffer,
  declineOffer,
  getEvent,
  getEventStandings,
  icsUrl,
  listEvents,
  registerEvent,
  unregisterEvent,
} from "./api.js";

type Tab = "upcoming" | "past";
type Filter = "" | "club_night" | "rapid" | "blitz" | "lecture";

type View = { kind: "list" } | { kind: "detail"; id: string };

export function EventsScreen({
  onHome,
  onProfile,
  onRating,
  initialEventId,
}: {
  onHome: () => void;
  onProfile?: () => void;
  onRating?: () => void;
  initialEventId?: string;
}) {
  const [tab, setTab] = useState<Tab>("upcoming");
  const [filter, setFilter] = useState<Filter>("");
  const [view, setView] = useState<View>(
    initialEventId ? { kind: "detail", id: initialEventId } : { kind: "list" },
  );
  const [items, setItems] = useState<EventListItem[]>([]);
  const [detail, setDetail] = useState<EventDetail | null>(null);
  const [standings, setStandings] = useState<TournamentStandingsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (view.kind !== "list") return;
    void (async () => {
      setLoading(true);
      setError(null);
      const res = await listEvents(tab, filter || undefined);
      setLoading(false);
      if (!res.ok) {
        setError(res.network ? t("states.offlineBody") : t("events.loadError"));
        return;
      }
      setItems(res.data.items);
    })();
  }, [tab, filter, view.kind]);

  useEffect(() => {
    if (view.kind !== "detail") return;
    void (async () => {
      setLoading(true);
      setError(null);
      setStandings(null);
      const res = await getEvent(view.id);
      setLoading(false);
      if (!res.ok) {
        setError(res.network ? t("states.offlineBody") : t("events.loadError"));
        setDetail(null);
        return;
      }
      setDetail(res.data);
      if (res.data.tournament) {
        const st = await getEventStandings(view.id);
        if (st.ok) setStandings(st.data);
      }
    })();
  }, [view]);

  if (view.kind === "detail") {
    return (
      <div className="app-shell">
        <header className="app-header">
          <div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setView({ kind: "list" })}
            >
              {t("actions.back")}
            </button>
            <h1>{detail?.title ?? t("events.detailTitle")}</h1>
          </div>
        </header>
        {loading ? <p className="muted">{t("a11y.loading")}</p> : null}
        {error ? <EmptyState title={t("states.errorTitle")} body={error} /> : null}
        {detail ? (
          <article className="event-detail">
            <p className="muted">{detail.regulation}</p>
            <p>
              {new Date(detail.startAt).toLocaleString("ru-RU", {
                timeZone: "Europe/Moscow",
              })}
            </p>
            {detail.venue ? (
              <p>
                {detail.venue.name}
                <br />
                <span className="muted">{detail.venue.address}</span>
                {detail.venue.mapUrl ? (
                  <>
                    <br />
                    <a href={detail.venue.mapUrl} target="_blank" rel="noreferrer">
                      {t("events.mapLink")}
                    </a>
                  </>
                ) : null}
              </p>
            ) : null}
            <p>
              {detail.capacity == null
                ? t("events.capacityUnlimited")
                : t("plurals.seats", {
                    count: Math.max(detail.capacity - detail.registeredCount, 0),
                  })}
              {" · "}
              {detail.registeredCount}/{detail.capacity ?? "∞"}
            </p>
            {detail.description ? <p>{detail.description}</p> : null}
            <p className="muted">{t("events.participantsSoon")}</p>
            {standings && standings.standings.length > 0 ? (
              <section>
                <h2>{t("events.standingsTitle")}</h2>
                <table>
                  <thead>
                    <tr>
                      <th>{t("events.standingsPlace")}</th>
                      <th>{t("events.standingsPlayer")}</th>
                      <th>{t("events.standingsPoints")}</th>
                      <th>{t("events.standingsRecord")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {standings.standings.map((row) => (
                      <tr key={row.memberId}>
                        <td>{row.place}</td>
                        <td>
                          {row.displayName ??
                            row.membershipNumber ??
                            row.memberId.slice(0, 8)}
                        </td>
                        <td>{row.points}</td>
                        <td>
                          +{row.wins} ={row.draws} −{row.losses}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ) : detail.tournament ? (
              <p className="muted">{t("events.standingsEmpty")}</p>
            ) : null}
            <RegistrationActions
              detail={detail}
              onError={setError}
              onRefresh={setDetail}
            />
            <p>
              <a href={icsUrl(detail.id)}>{t("events.addToCalendar")}</a>
            </p>
          </article>
        ) : null}
        <nav className="bottom-nav" aria-label={t("a11y.mainNav")}>
          <button type="button" onClick={onHome}>
            {t("nav.home")}
          </button>
          <button type="button" aria-current="page">
            {t("nav.events")}
          </button>
          <button type="button" onClick={onRating ?? onHome}>
            {t("nav.rating")}
          </button>
          <button type="button" onClick={onProfile ?? onHome}>
            {t("nav.profile")}
          </button>
        </nav>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">{t("brand.name")}</p>
          <h1>{t("events.calendarTitle")}</h1>
        </div>
      </header>

      <div className="tabs">
        <button
          type="button"
          aria-current={tab === "upcoming" ? "page" : undefined}
          onClick={() => setTab("upcoming")}
        >
          {t("events.tabUpcoming")}
        </button>
        <button
          type="button"
          aria-current={tab === "past" ? "page" : undefined}
          onClick={() => setTab("past")}
        >
          {t("events.tabPast")}
        </button>
      </div>

      <div className="filters">
        {(
          [
            ["", "events.filterAll"],
            ["club_night", "events.typeClubNight"],
            ["rapid", "events.filterRapid"],
            ["blitz", "events.filterBlitz"],
            ["lecture", "events.typeLecture"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value || "all"}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {loading ? <p className="muted">{t("a11y.loading")}</p> : null}
      {error ? <EmptyState title={t("states.errorTitle")} body={error} /> : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyState title={t("events.emptyTitle")} body={t("events.emptyBody")} />
      ) : (
        <ul className="event-list">
          {items.map((ev) => (
            <li key={ev.id}>
              <button
                type="button"
                onClick={() => setView({ kind: "detail", id: ev.id })}
              >
                <strong>{ev.title}</strong>
                <span className="muted">{formatDateTime(ev.startAt)}</span>
                <span className="muted">
                  {ev.venueName ?? "—"} · {ev.regulation}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <nav className="bottom-nav" aria-label={t("a11y.mainNav")}>
        <button type="button" onClick={onHome}>
          {t("nav.home")}
        </button>
        <button type="button" aria-current="page">
          {t("nav.events")}
        </button>
        <button type="button" onClick={onRating ?? onHome}>
          {t("nav.rating")}
        </button>
        <button type="button" onClick={onProfile ?? onHome}>
          {t("nav.profile")}
        </button>
      </nav>
    </div>
  );
}

function RegistrationActions({
  detail,
  onError,
  onRefresh,
}: {
  detail: EventDetail;
  onError: (msg: string) => void;
  onRefresh: (d: EventDetail) => void;
}) {
  const mine = detail.myRegistration;
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    if (!mine?.offerExpiresAt) return;
    const tick = () => {
      setRemainingMs(
        Math.max(0, new Date(mine.offerExpiresAt!).getTime() - Date.now()),
      );
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [mine?.offerExpiresAt]);

  async function refresh() {
    const refreshed = await getEvent(detail.id);
    if (refreshed.ok) onRefresh(refreshed.data);
  }

  if (mine?.status === "registered") {
    return (
      <div className="stack">
        <Button
          type="button"
          onClick={() => {
            void (async () => {
              const res = await unregisterEvent(detail.id);
              if (!res.ok) {
                onError(t("events.registerError"));
                return;
              }
              await refresh();
            })();
          }}
        >
          {t("events.unregister")}
        </Button>
      </div>
    );
  }

  if (mine?.status === "waitlisted") {
    return (
      <p>
        {t("events.waitlisted", {
          position: String(mine.waitlistPosition ?? "—"),
        })}
      </p>
    );
  }

  if (mine?.status === "offered" && mine.offerId) {
    return (
      <div className="stack">
        <p>
          {t("events.offerTitle")} · {t("timer.label")}: {formatDuration(remainingMs)}
        </p>
        <Button
          type="button"
          onClick={() => {
            void (async () => {
              const res = await acceptOffer(detail.id, mine.offerId!);
              if (!res.ok) {
                onError(t("events.offerError"));
                return;
              }
              await refresh();
            })();
          }}
        >
          {t("actions.confirm")}
        </Button>
        <Button
          type="button"
          onClick={() => {
            void (async () => {
              const res = await declineOffer(detail.id, mine.offerId!);
              if (!res.ok) {
                onError(t("events.offerError"));
                return;
              }
              await refresh();
            })();
          }}
        >
          {t("events.declineOffer")}
        </Button>
      </div>
    );
  }

  return (
    <div className="stack">
      <Button
        type="button"
        onClick={() => {
          void (async () => {
            const key =
              typeof crypto !== "undefined" && crypto.randomUUID
                ? crypto.randomUUID()
                : `reg-${Date.now()}`;
            const res = await registerEvent(detail.id, key);
            if (!res.ok) {
              onError(
                res.code === "event_full"
                  ? t("events.fullError")
                  : t("events.registerError"),
              );
              return;
            }
            await refresh();
          })();
        }}
      >
        {t("actions.register")}
      </Button>
    </div>
  );
}
