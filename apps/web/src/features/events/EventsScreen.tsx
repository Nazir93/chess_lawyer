import { useEffect, useState } from "react";
import { t, formatDateTime, formatDuration } from "@lcc/i18n";
import type {
  EventDetail,
  EventListItem,
  TournamentStandingsResponse,
} from "@lcc/contracts";
import { Button, EmptyState, EventCard, StandingsRow } from "@lcc/ui";
import {
  acceptOffer,
  declineOffer,
  getEvent,
  getEventStandings,
  icsUrl,
  coverFromFileId,
  listEvents,
  registerEvent,
  unregisterEvent,
} from "./api.js";
import { fileUrl } from "../catalog/api.js";

function spotsLabel(ev: { capacity: number | null; registeredCount: number }): string {
  if (ev.capacity == null) return t("events.capacityUnlimited");
  return t("plurals.seats", {
    count: Math.max(ev.capacity - ev.registeredCount, 0),
  });
}

function previewAvatars(
  preview: Array<{ displayName: string; avatarUrl: string | null }>,
) {
  return preview.map((p) => ({
    name: p.displayName,
    src: fileUrl(p.avatarUrl) ?? undefined,
  }));
}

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
            <EventCard
              title={detail.title}
              placeLine={
                detail.venue
                  ? `${detail.venue.name} · ${detail.venue.address}`
                  : (detail.venueName ?? "—")
              }
              dateLine={`${formatDateTime(detail.startAt)} · ${detail.regulation}`}
              coverUrl={coverFromFileId(
                detail.coverFileId ?? detail.venue?.coverFileId,
              )}
              hostName={detail.organizers[0]?.displayName}
              spotsLabel={spotsLabel(detail)}
              avatars={previewAvatars(detail.participantsPreview)}
              past={detail.status === "completed" || detail.status === "cancelled"}
            />
            {detail.venue?.mapUrl ? (
              <p>
                <a href={detail.venue.mapUrl} target="_blank" rel="noreferrer">
                  {t("events.mapLink")}
                </a>
              </p>
            ) : null}
            {detail.description ? <p>{detail.description}</p> : null}
            {detail.participantsPreview.length === 0 ? (
              <p className="muted">{t("events.participantsSoon")}</p>
            ) : null}
            {detail.completionSummary ? (
              <p className="muted">
                {t("events.completionSummary", {
                  attended: String(detail.completionSummary.attendedCount),
                  noShows: String(detail.completionSummary.noShowCount),
                })}
              </p>
            ) : null}
            {standings && standings.standings.length > 0 ? (
              <section>
                <h2>{t("events.standingsTitle")}</h2>
                <ul className="event-list">
                  {standings.standings.map((row) => (
                    <li key={row.memberId}>
                      <StandingsRow
                        rank={row.place}
                        name={
                          row.displayName ??
                          row.membershipNumber ??
                          row.memberId.slice(0, 8)
                        }
                        wdlLabel={`+${row.wins} =${row.draws} −${row.losses}`}
                        pointsLabel={String(row.points)}
                        medal={row.place <= 3}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ) : detail.tournament ? (
              <p className="muted">{t("events.standingsEmpty")}</p>
            ) : null}
            {detail.noShows.length > 0 ? (
              <section>
                <h2>{t("events.noShowsTitle")}</h2>
                <ul className="event-list">
                  {detail.noShows.map((row, i) => (
                    <li key={`${row.displayName}-${i}`}>{row.displayName}</li>
                  ))}
                </ul>
              </section>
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
              <EventCard
                title={ev.title}
                placeLine={ev.venueName ?? "—"}
                dateLine={`${formatDateTime(ev.startAt)} · ${ev.regulation}`}
                spotsLabel={spotsLabel(ev)}
                coverUrl={coverFromFileId(ev.coverFileId)}
                avatars={previewAvatars(ev.participantsPreview)}
                ctaLabel={t("events.openDetail")}
                onCta={() => setView({ kind: "detail", id: ev.id })}
              />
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
