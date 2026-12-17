import { useEffect, useState } from "react";
import { t, formatDateTime, formatDuration, type MessageKey } from "@lcc/i18n";
import type {
  EventDetail,
  EventListItem,
  MeResponse,
  TournamentStandingsResponse,
} from "@lcc/contracts";
import {
  AppHeader,
  Avatar,
  Badge,
  Button,
  EmptyState,
  EventCard,
  EventCardPast,
  FilterSheet,
  MetricTiles,
  RatingHistogram,
  StrengthScatter,
  ShareEveningCard,
  SkeletonEventCard,
  StandingsRow,
  TabBar,
  navigateWithTransition,
  statusTone,
} from "@lcc/ui";
import {
  acceptOffer,
  declineOffer,
  getEvent,
  getEventStandings,
  fetchEventIcs,
  coverFromFileId,
  listEvents,
  registerEvent,
  unregisterEvent,
} from "./api.js";
import { deliverCalendarFile } from "./add-to-calendar.js";
import { showEventRegisterCta } from "./event-card-cta.js";
import { eventCardCtaLabel } from "./event-card-cta-label.js";
import { offerAcceptErrorMessage } from "./offer-accept-error.js";
import { showUpcomingStatusBadge } from "./event-list-chrome.js";
import { toCardResultsTop } from "./past-results-top.js";
import { spotsLabel, spotsRemainingLabel } from "./spots-label.js";
import { getCatalogMember, fileUrl } from "../catalog/api.js";
import { fetchMe } from "../card/api.js";
import { fetchMyProfile } from "../profile/api.js";
import { formatRatingDelta, ratingDeltaTone } from "../rating/format.js";
import {
  buildRatingHistogram,
  buildStrengthScatter,
  type HistogramBandId,
} from "./evening-charts.js";
import { formatColorScore } from "./evening-stats.js";
import {
  appendRatingDelta,
  findOwnStanding,
  renderShareEveningPng,
  shareEveningResult,
  shouldShowShareEvening,
} from "./share-evening.js";

const HIST_BAND_KEYS: Record<HistogramBandId, MessageKey> = {
  novice: "events.histBand.novice",
  r1200: "events.histBand.r1200",
  r1400: "events.histBand.r1400",
  r1600: "events.histBand.r1600",
  r1800: "events.histBand.r1800",
};

function previewAvatars(
  preview: Array<{ displayName: string; avatarUrl: string | null }>,
) {
  return preview.map((p) => ({
    name: p.displayName,
    src: fileUrl(p.avatarUrl) ?? undefined,
  }));
}

function eventStatusLabel(
  status: EventDetail["status"] | EventListItem["status"],
): string {
  switch (status) {
    case "draft":
      return t("status.event.draft");
    case "published":
      return t("status.event.published");
    case "registration_closed":
      return t("status.event.registration_closed");
    case "completed":
      return t("status.event.completed");
    case "cancelled":
      return t("status.event.cancelled");
    default:
      return status;
  }
}

function organizerLine(detail: EventDetail): string | undefined {
  const name = detail.organizers[0]?.displayName;
  return name ? t("events.organizerLabel", { name }) : undefined;
}

type Tab = "upcoming" | "past";
type Filter = "" | "club_night" | "rapid" | "blitz" | "lecture";

const TYPE_FILTERS = [
  ["", "events.filterAll"],
  ["club_night", "events.typeClubNight"],
  ["rapid", "events.filterRapid"],
  ["blitz", "events.filterBlitz"],
  ["lecture", "events.typeLecture"],
] as const;

function filterLabel(filter: Filter): string {
  const hit = TYPE_FILTERS.find(([value]) => value === filter);
  return t(hit?.[1] ?? "events.filterAll");
}

type View = { kind: "list" } | { kind: "detail"; id: string };

export function EventsScreen({
  onHome,
  onProfile,
  onRating,
  onBell,
  unreadCount = 0,
  initialEventId,
}: {
  onHome: () => void;
  onProfile?: () => void;
  onRating?: () => void;
  onBell?: () => void;
  unreadCount?: number;
  initialEventId?: string;
}) {
  const [tab, setTab] = useState<Tab>("upcoming");
  const [filter, setFilter] = useState<Filter>("");
  const [view, setViewState] = useState<View>(
    initialEventId ? { kind: "detail", id: initialEventId } : { kind: "list" },
  );
  const setView = (next: View) => {
    navigateWithTransition(
      () => setViewState(next),
      next.kind === "detail" ? "forward" : "back",
      { resetScroll: true },
    );
  };
  const [items, setItems] = useState<EventListItem[]>([]);
  const [detail, setDetail] = useState<EventDetail | null>(null);
  const [standings, setStandings] = useState<TournamentStandingsResponse | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>();
  const [ratingDelta, setRatingDelta] = useState<number | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [icsBusy, setIcsBusy] = useState(false);
  const [icsNotice, setIcsNotice] = useState<string | null>(null);
  const [nextUpcoming, setNextUpcoming] = useState<EventListItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(view.kind === "list");
  const [filterOpen, setFilterOpen] = useState(false);

  useEffect(() => {
    if (view.kind !== "list") return;
    let ignore = false;
    void (async () => {
      setLoading(true);
      setError(null);
      const res = await listEvents(tab, filter || undefined);
      if (ignore) return;
      setLoading(false);
      if (!res.ok) {
        setError(res.network ? t("states.offlineBody") : t("events.loadError"));
        return;
      }
      setItems(res.data.items);
    })();
    return () => {
      ignore = true;
    };
  }, [tab, filter, view.kind]);

  useEffect(() => {
    if (view.kind !== "detail") return;
    let ignore = false;
    void (async () => {
      setLoading(true);
      setError(null);
      setStandings(null);
      setMe(null);
      setAvatarUrl(undefined);
      setRatingDelta(null);
      setShareNotice(null);
      setIcsBusy(false);
      setIcsNotice(null);
      setNextUpcoming(null);
      const res = await getEvent(view.id);
      if (ignore) return;
      setLoading(false);
      if (!res.ok) {
        setError(res.network ? t("states.offlineBody") : t("events.loadError"));
        setDetail(null);
        return;
      }
      setDetail(res.data);
      const needsShare =
        res.data.status === "completed" && Boolean(res.data.tournament);
      const [st, meRes, upcomingRes] = await Promise.all([
        res.data.tournament ? getEventStandings(view.id) : Promise.resolve(null),
        needsShare ? fetchMe() : Promise.resolve(null),
        res.data.status === "completed"
          ? listEvents("upcoming")
          : Promise.resolve(null),
      ]);
      if (ignore) return;
      const nextStandings = st && st.ok ? st.data : null;
      if (nextStandings) setStandings(nextStandings);
      const nextMe = meRes && meRes.ok ? meRes.data : null;
      if (nextMe) setMe(nextMe);
      if (upcomingRes && upcomingRes.ok) {
        const other = upcomingRes.data.items.find((ev) => ev.id !== view.id);
        setNextUpcoming(other ?? null);
      }
      if (!shouldShowShareEvening(res.data, nextStandings, nextMe) || !nextMe?.userId) {
        return;
      }
      const [profile, catalog] = await Promise.all([
        fetchMyProfile(),
        getCatalogMember(nextMe.userId),
      ]);
      if (ignore) return;
      if (profile.ok) {
        setAvatarUrl(fileUrl(profile.data.avatarUrl) ?? undefined);
      }
      if (catalog.ok) {
        const hist = catalog.data.tournamentHistory.find(
          (item) => item.eventId === view.id,
        );
        setRatingDelta(hist?.ratingDelta ?? null);
        if (!profile.ok) {
          setAvatarUrl(fileUrl(catalog.data.avatarUrl) ?? undefined);
        }
      }
    })();
    return () => {
      ignore = true;
    };
  }, [view]);

  if (view.kind === "detail") {
    const hasStandings = Boolean(standings && standings.standings.length > 0);
    return (
      <div className="app-shell">
        <AppHeader
          title={
            detail?.tournament ? t("events.typeTournament") : t("events.detailTitle")
          }
          onBack={() => setView({ kind: "list" })}
          onBell={onBell}
          unreadCount={unreadCount}
        />
        {loading ? <p className="muted">{t("a11y.loading")}</p> : null}
        {error ? <EmptyState title={t("states.errorTitle")} body={error} /> : null}
        {detail ? (
          <article className="event-detail">
            <EventCard
              title={detail.title}
              placeLine={
                detail.venue
                  ? [
                      detail.venue.name,
                      detail.venue.metro
                        ? t("events.metroLabel", { name: detail.venue.metro })
                        : null,
                      detail.venue.address,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : (detail.venueName ?? "—")
              }
              dateLine={`${formatDateTime(detail.startAt)} · ${detail.regulation}`}
              coverUrl={coverFromFileId(
                detail.coverFileId ?? detail.venue?.coverFileId,
              )}
              hostName={organizerLine(detail)}
              spotsLabel={
                detail.status === "published" || detail.status === "registration_closed"
                  ? spotsRemainingLabel(detail)
                  : undefined
              }
              avatars={previewAvatars(detail.participantsPreview)}
              peopleTotal={detail.registeredCount}
              past={detail.status === "completed" || detail.status === "cancelled"}
              statusSlot={
                <Badge tone={statusTone("event", detail.status)}>
                  {eventStatusLabel(detail.status)}
                </Badge>
              }
            />
            {detail.venue?.mapUrl ? (
              <section className="home-card">
                <p className="home-section-label">{t("events.venueTitle")}</p>
                <p>
                  <a href={detail.venue.mapUrl} target="_blank" rel="noreferrer">
                    {t("events.mapLink")}
                  </a>
                </p>
              </section>
            ) : null}
            {detail.description ? (
              <section className="home-card">
                <p className="home-section-label">{t("events.aboutTitle")}</p>
                <p>{detail.description}</p>
              </section>
            ) : null}
            {detail.status === "published" ||
            detail.status === "registration_closed" ? (
              <AddToCalendarCard
                eventId={detail.id}
                title={detail.title}
                busy={icsBusy}
                notice={icsNotice}
                onBusy={setIcsBusy}
                onNotice={setIcsNotice}
              />
            ) : null}
            {hasStandings ? (
              <section className="home-card event-standings-cta">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    document
                      .getElementById("event-standings")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  {t("events.standingsCta")}
                </Button>
              </section>
            ) : null}
            {detail.completionSummary ? (
              <section className="home-card">
                <p className="home-section-label">{t("events.completionTitle")}</p>
                <p>
                  {standings?.eveningStats
                    ? t("events.completionSummaryWithGames", {
                        attended: String(detail.completionSummary.attendedCount),
                        noShows: String(detail.completionSummary.noShowCount),
                        games: String(standings.eveningStats.games),
                      })
                    : t("events.completionSummary", {
                        attended: String(detail.completionSummary.attendedCount),
                        noShows: String(detail.completionSummary.noShowCount),
                      })}
                </p>
              </section>
            ) : null}
            {standings?.eveningStats ? (
              <section className="home-card">
                <p className="home-section-label">{t("events.eveningStatsTitle")}</p>
                <MetricTiles
                  items={[
                    {
                      value: String(standings.eveningStats.played),
                      label: t("events.eveningPlayed"),
                    },
                    {
                      value: String(standings.eveningStats.firstTimers),
                      label: t("events.eveningFirstTimers"),
                    },
                    {
                      value: String(standings.eveningStats.games),
                      label: t("events.eveningGames"),
                    },
                    {
                      value: formatColorScore(
                        standings.eveningStats.whitePoints,
                        standings.eveningStats.blackPoints,
                      ),
                      label: t("events.eveningColors"),
                    },
                  ]}
                />
                {standings.standings.length > 0 ? (
                  <>
                    <p className="home-section-label event-charts-label">
                      {t("events.histTitle")}
                    </p>
                    <p className="event-chart-legend muted">
                      <span className="event-chart-legend__swatch event-chart-legend__swatch--rated" />
                      {t("events.histLegendRated")}
                      <span className="event-chart-legend__swatch event-chart-legend__swatch--novice" />
                      {t("events.histLegendNovice")}
                    </p>
                    <RatingHistogram
                      ariaLabel={t("events.histAria")}
                      bands={buildRatingHistogram(standings.standings).map((band) => ({
                        id: band.id,
                        count: band.count,
                        label: t(HIST_BAND_KEYS[band.id]),
                      }))}
                    />
                    <p className="home-section-label event-charts-label">
                      {t("events.scatterTitle")}
                    </p>
                    <p className="muted event-scatter-hint">
                      {t("events.scatterHint")}
                    </p>
                    <StrengthScatter
                      ariaLabel={t("events.scatterAria")}
                      emptyLabel={t("events.scatterEmpty")}
                      points={buildStrengthScatter(standings.standings)}
                    />
                  </>
                ) : null}
              </section>
            ) : null}
            {detail.organizers.length > 0 ? (
              <section className="home-card">
                <p className="home-section-label">
                  {detail.organizers.length > 1
                    ? t("events.organizersTitleMany")
                    : t("events.organizersTitle")}
                </p>
                <ul className="event-organizers">
                  {detail.organizers.map((org, i) => (
                    <li key={`${org.displayName}-${i}`} className="event-organizer-row">
                      <Avatar name={org.displayName} />
                      <span>{org.displayName}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {hasStandings && standings ? (
              <section id="event-standings" className="home-card">
                <div className="event-standings-head">
                  <p className="home-section-label">
                    {t("events.standingsCount", {
                      count: String(standings.standings.length),
                    })}
                  </p>
                  <p className="home-section-label event-standings-head__points">
                    {t("events.standingsPoints")}
                  </p>
                </div>
                <ul className="home-standings">
                  {standings.standings.map((row) => (
                    <li key={row.memberId}>
                      <StandingsRow
                        rank={row.place}
                        name={
                          row.displayName ??
                          row.membershipNumber ??
                          row.memberId.slice(0, 8)
                        }
                        rating={row.rating}
                        ratingDelta={row.ratingDelta}
                        ratingDeltaLabel={
                          row.ratingDelta != null
                            ? formatRatingDelta(row.ratingDelta)
                            : undefined
                        }
                        ratingDeltaTone={ratingDeltaTone(row.ratingDelta)}
                        avatarSrc={fileUrl(row.avatarUrl ?? null) ?? null}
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
            {shouldShowShareEvening(detail, standings, me) && standings && me ? (
              <ShareEveningSection
                detail={detail}
                standings={standings}
                me={me}
                avatarUrl={avatarUrl}
                ratingDelta={ratingDelta}
                notice={shareNotice}
                onNotice={setShareNotice}
              />
            ) : null}
            {detail.noShows.length > 0 ? (
              <section className="home-card">
                <p className="home-section-label">
                  {t("events.noShowsTitleCount", {
                    count: String(
                      detail.completionSummary?.noShowCount ?? detail.noShows.length,
                    ),
                  })}
                </p>
                <ul className="event-noshows">
                  {detail.noShows.map((row, i) => (
                    <li key={`${row.displayName}-${i}`} className="event-noshow-row">
                      <Avatar
                        name={row.displayName}
                        src={fileUrl(row.avatarUrl ?? null) ?? undefined}
                      />
                      <div className="event-noshow-row__text">
                        <span className="event-noshow-row__name">
                          {row.displayName}
                        </span>
                        {row.rating != null ? (
                          <span className="muted event-noshow-row__rating">
                            {row.provisional
                              ? t("events.ratingProvisionalMark", {
                                  rating: String(row.rating),
                                })
                              : String(row.rating)}
                          </span>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {(() => {
              const mine = detail.myRegistration;
              const showRegActions =
                mine?.status === "registered" ||
                mine?.status === "waitlisted" ||
                mine?.status === "offered" ||
                showEventRegisterCta({
                  status: detail.status,
                  cutoffAt: detail.cutoffAt,
                  myRegistration: mine,
                });
              if (!showRegActions) return null;
              return (
                <div className="event-actions-dock">
                  <RegistrationActions
                    detail={detail}
                    onError={setError}
                    onRefresh={setDetail}
                  />
                </div>
              );
            })()}
            {nextUpcoming && detail.status === "completed" ? (
              <section className="home-card">
                <p className="home-section-label">{t("events.nextUpcomingTitle")}</p>
                <EventCard
                  title={nextUpcoming.title}
                  placeLine={nextUpcoming.venueName ?? ""}
                  dateLine={`${formatDateTime(nextUpcoming.startAt)} · ${nextUpcoming.regulation}`}
                  coverUrl={coverFromFileId(nextUpcoming.coverFileId)}
                  hostName={
                    nextUpcoming.hostName
                      ? t("events.organizerLabel", { name: nextUpcoming.hostName })
                      : undefined
                  }
                  spotsLabel={spotsLabel(nextUpcoming)}
                  avatars={previewAvatars(nextUpcoming.participantsPreview)}
                  peopleTotal={nextUpcoming.registeredCount}
                  ctaLabel={eventCardCtaLabel({
                    status: nextUpcoming.status,
                    cutoffAt: nextUpcoming.cutoffAt,
                    myRegistration: nextUpcoming.myRegistration,
                    registerLabel: t("events.nextUpcomingCta"),
                  })}
                  onCta={() => setView({ kind: "detail", id: nextUpcoming.id })}
                />
              </section>
            ) : null}
          </article>
        ) : null}
        <TabBar
          active="events"
          onChange={(id) => {
            if (id === "events") {
              setView({ kind: "list" });
              return;
            }
            if (id === "home") onHome();
            else if (id === "rating") (onRating ?? onHome)();
            else if (id === "profile") (onProfile ?? onHome)();
          }}
        />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <AppHeader
        title={t("events.calendarTitle")}
        onBell={onBell}
        unreadCount={unreadCount}
      />

      <div className="tabs" role="group" aria-label={t("events.calendarTitle")}>
        <button
          type="button"
          aria-pressed={tab === "upcoming"}
          aria-selected={tab === "upcoming"}
          onClick={() => setTab("upcoming")}
        >
          {t("events.tabUpcoming")}
        </button>
        <button
          type="button"
          aria-pressed={tab === "past"}
          aria-selected={tab === "past"}
          onClick={() => setTab("past")}
        >
          {t("events.tabPast")}
        </button>
      </div>

      <div className="events-toolbar">
        <Button type="button" variant="ghost" onClick={() => setFilterOpen(true)}>
          {t("events.filterTrigger", { value: filterLabel(filter) })}
        </Button>
      </div>

      <FilterSheet
        open={filterOpen}
        onOpenChange={setFilterOpen}
        title={t("events.filterSheetTitle")}
      >
        <div className="stack">
          {TYPE_FILTERS.map(([value, label]) => (
            <Button
              key={value || "all"}
              type="button"
              variant={filter === value ? "primary" : "secondary"}
              aria-pressed={filter === value}
              onClick={() => {
                setFilter(value);
                setFilterOpen(false);
              }}
            >
              {t(label)}
            </Button>
          ))}
        </div>
      </FilterSheet>

      {loading ? (
        <div
          className="home-upcoming-list"
          aria-busy="true"
          aria-label={t("a11y.loading")}
        >
          <SkeletonEventCard />
          <SkeletonEventCard />
        </div>
      ) : null}
      {error ? <EmptyState title={t("states.errorTitle")} body={error} /> : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyState title={t("events.emptyTitle")} body={t("events.emptyBody")} />
      ) : null}
      {!loading && !error && items.length > 0 ? (
        <ul className="event-list">
          {items.map((ev) => {
            const Card = tab === "past" ? EventCardPast : EventCard;
            return (
              <li key={ev.id}>
                <Card
                  title={ev.title}
                  placeLine={ev.venueName ?? "—"}
                  dateLine={`${formatDateTime(ev.startAt)} · ${ev.regulation}`}
                  spotsLabel={tab === "upcoming" ? spotsLabel(ev) : undefined}
                  coverUrl={coverFromFileId(ev.coverFileId)}
                  hostName={
                    ev.hostName
                      ? t("events.organizerLabel", { name: ev.hostName })
                      : undefined
                  }
                  avatars={previewAvatars(ev.participantsPreview)}
                  peopleTotal={ev.registeredCount}
                  ctaLabel={eventCardCtaLabel({
                    status: ev.status,
                    cutoffAt: ev.cutoffAt,
                    myRegistration: ev.myRegistration,
                  })}
                  resultsTop={tab === "past" ? toCardResultsTop(ev.resultsTop) : []}
                  statusSlot={
                    tab === "past" || showUpcomingStatusBadge(ev.status) ? (
                      <Badge tone={statusTone("event", ev.status)}>
                        {eventStatusLabel(ev.status)}
                      </Badge>
                    ) : undefined
                  }
                  onCta={() => setView({ kind: "detail", id: ev.id })}
                />
              </li>
            );
          })}
        </ul>
      ) : null}

      <TabBar
        active="events"
        onChange={(id) => {
          if (id === "home") onHome();
          else if (id === "rating") (onRating ?? onHome)();
          else if (id === "profile") (onProfile ?? onHome)();
        }}
      />
    </div>
  );
}

function ShareEveningSection({
  detail,
  standings,
  me,
  avatarUrl,
  ratingDelta,
  notice,
  onNotice,
}: {
  detail: EventDetail;
  standings: TournamentStandingsResponse;
  me: MeResponse;
  avatarUrl?: string;
  ratingDelta: number | null;
  notice: string | null;
  onNotice: (msg: string | null) => void;
}) {
  const [sharing, setSharing] = useState(false);
  const own = findOwnStanding(standings.standings, me.membershipNumber);
  if (!own) return null;

  const displayName =
    me.displayName?.trim() ||
    own.displayName ||
    me.membershipNumber ||
    t("events.shareEveningLabel");
  const venueLine = detail.venue
    ? [
        detail.venue.name,
        detail.venue.metro
          ? t("events.metroLabel", { name: detail.venue.metro })
          : null,
        detail.venue.address,
      ]
        .filter(Boolean)
        .join(" · ")
    : (detail.venueName ?? "—");
  const dateLine = `${formatDateTime(detail.startAt)} · ${detail.regulation}`;
  const placeLabel = t("events.sharePlaceOf", {
    n: String(standings.standings.length),
  });
  const pointsLabel = new Intl.NumberFormat("ru-RU").format(own.points);
  const pointsUnit = t("events.sharePointsUnit");
  const siteLabel = t("events.shareSite");
  const deltaLabel = ratingDelta != null ? formatRatingDelta(ratingDelta) : undefined;
  const ratingSub = deltaLabel ? t("events.shareRatingSub") : undefined;

  const onShare = async () => {
    if (sharing) return;
    setSharing(true);
    const payload = {
      brand: t("brand.name"),
      evening: t("events.shareEveningLabel"),
      title: detail.title,
      name: displayName,
      place: own.place,
      field: standings.standings.length,
      placeLabel,
      points: own.points,
      pointsLabel,
      pointsUnit,
      venue: venueLine,
      date: dateLine,
      siteLabel,
      ratingDelta: deltaLabel,
      ratingSub,
    };
    const text = appendRatingDelta(
      t("events.shareText", {
        brand: payload.brand,
        evening: payload.evening,
        title: payload.title,
        name: payload.name,
        place: String(payload.place),
        field: String(payload.field),
        points: payload.pointsLabel,
        pointsUnit: payload.pointsUnit,
        venue: payload.venue,
        date: payload.date,
      }),
      payload.ratingDelta,
    );
    const png = await renderShareEveningPng(payload);
    const result = await shareEveningResult(text, png);
    setSharing(false);
    if (result === "copied") onNotice(t("events.shareCopied"));
    else if (result === "failed") onNotice(t("events.shareFailed"));
    else onNotice(null);
  };

  return (
    <section className="home-card event-share-evening">
      <p className="home-section-label">{t("events.shareSectionLabel")}</p>
      <ShareEveningCard
        displayName={displayName}
        avatarSrc={avatarUrl}
        place={own.place}
        placeLabel={placeLabel}
        pointsLabel={pointsLabel}
        pointsSubLabel={pointsUnit}
        ratingDeltaLabel={deltaLabel}
        ratingSubLabel={ratingSub}
        venueLine={venueLine}
        dateLine={dateLine}
        siteLabel={siteLabel}
        eveningLabel={t("events.shareEveningLabel")}
        brandLabel={t("brand.name")}
      />
      <Button type="button" disabled={sharing} onClick={() => void onShare()}>
        {t("events.shareAction")}
      </Button>
      {notice ? <p className="muted">{notice}</p> : null}
    </section>
  );
}

function AddToCalendarCard({
  eventId,
  title,
  busy,
  notice,
  onBusy,
  onNotice,
}: {
  eventId: string;
  title: string;
  busy: boolean;
  notice: string | null;
  onBusy: (next: boolean) => void;
  onNotice: (msg: string | null) => void;
}) {
  return (
    <section className="home-card event-add-calendar">
      <p className="home-section-label">{t("events.addToCalendar")}</p>
      <p className="muted">{t("events.addToCalendarBody")}</p>
      <Button
        type="button"
        variant="secondary"
        disabled={busy}
        onClick={() => {
          void (async () => {
            if (busy) return;
            onBusy(true);
            onNotice(null);
            const file = await fetchEventIcs(eventId);
            if (!file.ok) {
              onBusy(false);
              onNotice(t("events.addToCalendarError"));
              return;
            }
            const result = await deliverCalendarFile({
              blob: file.blob,
              filename: file.filename,
              title,
            });
            onBusy(false);
            if (result === "failed") {
              onNotice(t("events.addToCalendarError"));
              return;
            }
            if (result === "cancelled") {
              onNotice(null);
              return;
            }
            onNotice(t("events.addToCalendarDone"));
          })();
        }}
      >
        {busy ? t("events.addToCalendarBusy") : t("events.addToCalendar")}
      </Button>
      {notice ? <p className="muted">{notice}</p> : null}
    </section>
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
  const [remainingMs, setRemainingMs] = useState(() => {
    if (!mine?.offerExpiresAt) return 0;
    return Math.max(0, new Date(mine.offerExpiresAt).getTime() - Date.now());
  });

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
        <p className="toast" role="status">
          {t("events.registerConfirmed")}
        </p>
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
      <div className="stack">
        <p className="toast" role="status">
          {t("events.waitlistConfirmed", {
            position: String(mine.waitlistPosition ?? "—"),
          })}
        </p>
      </div>
    );
  }

  if (mine?.status === "offered" && mine.offerId) {
    if (remainingMs <= 0 && mine.offerExpiresAt) {
      return (
        <div className="stack">
          <p className="error" role="status">
            {t("events.offerExpired")}
          </p>
          <Button type="button" variant="secondary" onClick={() => void refresh()}>
            {t("actions.retry")}
          </Button>
        </div>
      );
    }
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
                onError(offerAcceptErrorMessage(res.code));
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

  if (
    !showEventRegisterCta({
      status: detail.status,
      cutoffAt: detail.cutoffAt,
      myRegistration: mine,
    })
  ) {
    return null;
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
