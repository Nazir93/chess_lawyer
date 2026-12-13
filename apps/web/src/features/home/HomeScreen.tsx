import { useCallback, useEffect, useState } from "react";
import { t, formatDateTime } from "@lcc/i18n";
import type { HomeResponse } from "@lcc/contracts";
import type { NavDirection, ThemeMode } from "@lcc/ui";
import {
  AppHeader,
  BrandMark,
  Button,
  CountUp,
  EmptyState,
  EventCard,
  ShinyText,
  SpotlightCard,
  StandingsRow,
  TabBar,
  WdlBar,
  navigateWithTransition,
} from "@lcc/ui";
import { ClockScreen } from "../clock/ClockScreen.js";
import type { ClockState } from "../clock/clock-machine.js";
import { TrainersFlow } from "../trainers/TrainersFlow.js";
import { EventsScreen } from "../events/EventsScreen.js";
import { MyEventsScreen } from "../events/MyEventsScreen.js";
import { NotificationsScreen } from "../notifications/NotificationsScreen.js";
import { listNotifications } from "../notifications/api.js";
import { ProfileScreen } from "../profile/ProfileScreen.js";
import { RatingScreen } from "../rating/RatingScreen.js";
import { formatRatingDelta, winRatePct } from "../rating/format.js";
import { AnnouncementsScreen } from "./AnnouncementsScreen.js";
import { coverFromFileId } from "../events/api.js";
import { eventCardCtaLabel } from "../events/event-card-cta-label.js";
import { spotsLabel } from "../events/spots-label.js";
import { fileUrl } from "../catalog/api.js";
import { fetchHome } from "./api.js";

type Phase =
  | { kind: "loading" }
  | { kind: "ready"; home: HomeResponse }
  | { kind: "error"; message: string };

type Screen =
  | { kind: "home" }
  | { kind: "events"; eventId?: string }
  | { kind: "myEvents"; tab?: "upcoming" | "waitlist" | "past" }
  | { kind: "inbox" }
  | { kind: "profile" }
  | { kind: "rating" }
  | { kind: "announcements"; announcementId?: string }
  | { kind: "clock" }
  | { kind: "trainers" };

export function HomeScreen({
  selfUserId = null,
  theme,
  setTheme,
}: {
  selfUserId?: string | null;
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [toast, setToast] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>({ kind: "home" });
  const [unreadCount, setUnreadCount] = useState(0);
  const [clockSession, setClockSession] = useState<ClockState | null>(null);
  const onClockSessionChange = useCallback((s: ClockState) => {
    setClockSession(s);
  }, []);
  const go = useCallback((next: Screen, direction: NavDirection) => {
    navigateWithTransition(() => setScreen(next), direction, { resetScroll: true });
  }, []);
  const onTab = useCallback(
    (id: "home" | "events" | "rating" | "profile") => {
      if (id === screen.kind) return;
      go({ kind: id }, "tab");
    },
    [go, screen.kind],
  );

  // Refetch whenever Home is shown so register/unregister from Events updates CTAs.
  useEffect(() => {
    if (screen.kind !== "home") return;
    let ignore = false;
    void (async () => {
      const res = await fetchHome();
      if (ignore) return;
      if (!res.ok) {
        setPhase({
          kind: "error",
          message: res.network ? t("states.offlineBody") : t("states.errorBody"),
        });
        return;
      }
      setPhase({ kind: "ready", home: res.data });
      const inbox = await listNotifications();
      if (!ignore && inbox.ok) setUnreadCount(inbox.data.unreadCount);
    })();
    return () => {
      ignore = true;
    };
  }, [screen.kind]);

  if (screen.kind === "events") {
    return (
      <EventsScreen
        initialEventId={screen.eventId}
        onHome={() => onTab("home")}
        onProfile={() => onTab("profile")}
        onRating={() => onTab("rating")}
        onBell={() => go({ kind: "inbox" }, "forward")}
        unreadCount={unreadCount}
      />
    );
  }

  if (screen.kind === "rating") {
    return (
      <RatingScreen
        onHome={() => onTab("home")}
        onEvents={() => onTab("events")}
        onProfile={() => onTab("profile")}
      />
    );
  }

  if (screen.kind === "myEvents") {
    return (
      <MyEventsScreen
        onBack={() => go({ kind: "home" }, "back")}
        onBell={() => go({ kind: "inbox" }, "forward")}
        unreadCount={unreadCount}
        initialTab={screen.tab}
        onOpenEvent={(eventId) => go({ kind: "events", eventId }, "forward")}
      />
    );
  }

  if (screen.kind === "inbox") {
    return (
      <NotificationsScreen
        onBack={() => {
          go({ kind: "home" }, "back");
          void listNotifications().then((res) => {
            if (res.ok) setUnreadCount(res.data.unreadCount);
          });
        }}
        onNavigate={(target) => {
          if (target.kind === "event") {
            go({ kind: "events", eventId: target.eventId }, "forward");
            return;
          }
          if (target.kind === "announcement") {
            go(
              {
                kind: "announcements",
                announcementId: target.announcementId,
              },
              "forward",
            );
            return;
          }
          setToast(t("inbox.applicationHint"));
          go({ kind: "home" }, "back");
        }}
      />
    );
  }

  if (screen.kind === "announcements") {
    return (
      <AnnouncementsScreen
        announcementId={screen.announcementId}
        onBack={() => go({ kind: "home" }, "back")}
        onBell={() => go({ kind: "inbox" }, "forward")}
        unreadCount={unreadCount}
      />
    );
  }

  if (screen.kind === "profile") {
    return (
      <ProfileScreen
        theme={theme}
        setTheme={setTheme}
        selfUserId={selfUserId}
        onHome={() => onTab("home")}
        onEvents={() => onTab("events")}
        onRating={() => onTab("rating")}
        onMyEvents={() => go({ kind: "myEvents" }, "forward")}
      />
    );
  }

  if (screen.kind === "clock") {
    return (
      <ClockScreen
        selfUserId={selfUserId}
        initial={clockSession}
        onSessionChange={onClockSessionChange}
        onBack={() => go({ kind: "home" }, "back")}
        onBell={() => go({ kind: "inbox" }, "forward")}
        unreadCount={unreadCount}
      />
    );
  }

  if (screen.kind === "trainers") {
    return (
      <TrainersFlow
        onBack={() => go({ kind: "home" }, "back")}
        onBell={() => go({ kind: "inbox" }, "forward")}
        unreadCount={unreadCount}
      />
    );
  }

  if (phase.kind === "loading") {
    return (
      <main className="shell lcc-splash-mark">
        <BrandMark />
        <p>{t("auth.splashLoading")}</p>
      </main>
    );
  }

  if (phase.kind === "error") {
    return (
      <main className="shell">
        <EmptyState title={t("states.errorTitle")} body={phase.message} />
        <Button type="button" onClick={() => window.location.reload()}>
          {t("actions.retry")}
        </Button>
      </main>
    );
  }

  const { home } = phase;
  const statusLabel = home.honorary ? t("home.statusHonorary") : t("home.statusActive");
  const upcoming = home.sections.upcomingEvents ?? [];
  const myRating = home.sections.myRating;
  const recent = home.sections.recentResults;

  return (
    <div className="app-shell">
      <AppHeader
        title={t("brand.name")}
        onBell={() => go({ kind: "inbox" }, "forward")}
        unreadCount={unreadCount}
      />

      <header className="home-hero">
        <h1 className="home-hero__greeting">
          {t("home.greeting", { name: home.displayName })}
        </h1>
        <p className="muted home-hero__meta">
          {t("home.numberLabel")}: {home.membershipNumber} · {statusLabel}
        </p>
      </header>

      {toast ? <p className="muted">{toast}</p> : null}

      <section className="home-sections">
        <section className="home-section">
          <p className="home-section-label">{t("now.title")}</p>
          <SpotlightCard className="home-card home-now">
            <EmptyState title={t("now.emptyTitle")} body={t("now.emptyBody")} />
            <div className="home-now-actions">
              <Button type="button" onClick={() => go({ kind: "clock" }, "forward")}>
                {t("now.openClock")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => go({ kind: "trainers" }, "forward")}
              >
                {t("now.openTrainers")}
              </Button>
              <Button type="button" variant="ghost" onClick={() => onTab("events")}>
                {t("now.toEvents")}
              </Button>
            </div>
          </SpotlightCard>
        </section>

        <section className="home-section">
          <p className="home-section-label">{t("home.nextEventTitle")}</p>
          {upcoming.length === 0 ? (
            <p className="muted">{t("home.nextEventEmpty")}</p>
          ) : (
            <div className="home-upcoming-list">
              {upcoming.map((ev) => (
                <EventCard
                  key={ev.id}
                  title={ev.title}
                  placeLine={ev.venueName ?? ""}
                  dateLine={`${formatDateTime(ev.startAt)} · ${ev.regulation}`}
                  coverUrl={coverFromFileId(ev.coverFileId)}
                  hostName={
                    ev.hostName
                      ? t("events.organizerLabel", { name: ev.hostName })
                      : undefined
                  }
                  spotsLabel={spotsLabel(ev)}
                  avatars={ev.participantsPreview.map((p) => ({
                    name: p.displayName,
                    src: fileUrl(p.avatarUrl) ?? undefined,
                  }))}
                  peopleTotal={ev.registeredCount}
                  ctaLabel={eventCardCtaLabel({
                    status: ev.status,
                    cutoffAt: ev.cutoffAt,
                    myRegistration: ev.myRegistration,
                  })}
                  onCta={() => go({ kind: "events", eventId: ev.id }, "forward")}
                />
              ))}
            </div>
          )}
          <p className="home-section-footer">
            <Button
              type="button"
              variant="ghost"
              onClick={() => go({ kind: "myEvents" }, "forward")}
            >
              {t("myEvents.open")}
            </Button>
          </p>
        </section>

        <section className="home-section">
          <p className="home-section-label">{t("home.ratingTitle")}</p>
          {myRating ? (
            <SpotlightCard className="home-card">
              <p className="home-rating-value">
                <ShinyText>
                  <CountUp value={myRating.rating} memoryKey="home-rating" />
                </ShinyText>
                <span className="muted">
                  {" · "}
                  {formatRatingDelta(myRating.delta)}
                  {myRating.provisional ? ` · ${t("home.ratingProvisional")}` : ""}
                </span>
              </p>
              <WdlBar
                wins={myRating.wins}
                draws={myRating.draws}
                losses={myRating.losses}
                gamesLabel={t("clubRating.gamesCount", {
                  count: myRating.ratedGamesCount,
                })}
                winRateLabel={t("clubRating.winRate", {
                  pct: winRatePct(myRating.wins, myRating.draws, myRating.losses),
                })}
              />
              <Button type="button" variant="ghost" onClick={() => onTab("rating")}>
                {t("home.openRating")}
              </Button>
            </SpotlightCard>
          ) : (
            <p className="muted">{t("home.ratingEmpty")}</p>
          )}
        </section>

        <section className="home-section">
          <p className="home-section-label">{t("home.resultsTitle")}</p>
          {recent ? (
            <SpotlightCard className="home-card">
              <h2 className="home-card__title">{recent.title}</h2>
              <p className="muted">{formatDateTime(recent.startAt)}</p>
              <ul className="home-standings">
                {recent.top.map((row, idx) => (
                  <li key={`${row.place}-${idx}`}>
                    <StandingsRow
                      rank={row.place}
                      name={row.displayName}
                      pointsLabel={String(row.points)}
                      medal={row.place <= 3}
                    />
                  </li>
                ))}
              </ul>
              <Button
                type="button"
                variant="secondary"
                onClick={() => go({ kind: "myEvents", tab: "past" }, "forward")}
              >
                {t("home.resultsAllPast")}
              </Button>
            </SpotlightCard>
          ) : (
            <p className="muted">{t("home.resultsEmpty")}</p>
          )}
        </section>

        <section className="home-section">
          <p className="home-section-label">{t("home.announcementsTitle")}</p>
          {home.sections.announcements.length === 0 ? (
            <p className="muted">{t("home.announcementsEmpty")}</p>
          ) : (
            <SpotlightCard className="home-card">
              <ul className="event-list">
                {home.sections.announcements.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      className="linkish"
                      onClick={() =>
                        go(
                          {
                            kind: "announcements",
                            announcementId: row.id,
                          },
                          "forward",
                        )
                      }
                    >
                      <strong>{row.title}</strong>
                      <span className="muted">
                        {" · "}
                        {formatDateTime(row.publishedAt)}
                      </span>
                      <p>{row.bodyPreview}</p>
                    </button>
                  </li>
                ))}
              </ul>
              <Button
                type="button"
                variant="ghost"
                onClick={() => go({ kind: "announcements" }, "forward")}
              >
                {t("home.announcementsMore")}
              </Button>
            </SpotlightCard>
          )}
        </section>
      </section>

      <TabBar active="home" onChange={onTab} />
    </div>
  );
}
