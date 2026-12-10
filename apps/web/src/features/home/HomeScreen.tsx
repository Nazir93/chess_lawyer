import { useCallback, useEffect, useState } from "react";
import { t, formatDateTime } from "@lcc/i18n";
import type { HomeResponse } from "@lcc/contracts";
import type { ThemeMode } from "@lcc/ui";
import {
  AppHeader,
  BrandMark,
  Button,
  EmptyState,
  EventCard,
  StandingsRow,
  TabBar,
  WdlBar,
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
        onHome={() => setScreen({ kind: "home" })}
        onProfile={() => setScreen({ kind: "profile" })}
        onRating={() => setScreen({ kind: "rating" })}
        onBell={() => setScreen({ kind: "inbox" })}
        unreadCount={unreadCount}
      />
    );
  }

  if (screen.kind === "rating") {
    return (
      <RatingScreen
        onHome={() => setScreen({ kind: "home" })}
        onEvents={() => setScreen({ kind: "events" })}
        onProfile={() => setScreen({ kind: "profile" })}
      />
    );
  }

  if (screen.kind === "myEvents") {
    return (
      <MyEventsScreen
        onBack={() => setScreen({ kind: "home" })}
        onBell={() => setScreen({ kind: "inbox" })}
        unreadCount={unreadCount}
        initialTab={screen.tab}
        onOpenEvent={(eventId) => setScreen({ kind: "events", eventId })}
      />
    );
  }

  if (screen.kind === "inbox") {
    return (
      <NotificationsScreen
        onBack={() => {
          setScreen({ kind: "home" });
          void listNotifications().then((res) => {
            if (res.ok) setUnreadCount(res.data.unreadCount);
          });
        }}
        onNavigate={(target) => {
          if (target.kind === "event") {
            setScreen({ kind: "events", eventId: target.eventId });
            return;
          }
          if (target.kind === "announcement") {
            setScreen({
              kind: "announcements",
              announcementId: target.announcementId,
            });
            return;
          }
          setToast(t("inbox.applicationHint"));
          setScreen({ kind: "home" });
        }}
      />
    );
  }

  if (screen.kind === "announcements") {
    return (
      <AnnouncementsScreen
        announcementId={screen.announcementId}
        onBack={() => setScreen({ kind: "home" })}
        onBell={() => setScreen({ kind: "inbox" })}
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
        onHome={() => setScreen({ kind: "home" })}
        onEvents={() => setScreen({ kind: "events" })}
        onRating={() => setScreen({ kind: "rating" })}
        onMyEvents={() => setScreen({ kind: "myEvents" })}
      />
    );
  }

  if (screen.kind === "clock") {
    return (
      <ClockScreen
        selfUserId={selfUserId}
        initial={clockSession}
        onSessionChange={onClockSessionChange}
        onBack={() => setScreen({ kind: "home" })}
        onBell={() => setScreen({ kind: "inbox" })}
        unreadCount={unreadCount}
      />
    );
  }

  if (screen.kind === "trainers") {
    return (
      <TrainersFlow
        onBack={() => setScreen({ kind: "home" })}
        onBell={() => setScreen({ kind: "inbox" })}
        unreadCount={unreadCount}
      />
    );
  }

  if (phase.kind === "loading") {
    return (
      <main className="shell">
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
        onBell={() => setScreen({ kind: "inbox" })}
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
          <article className="home-card home-now">
            <div className="home-now__mark" aria-hidden>
              <BrandMark showWordmark={false} />
            </div>
            <EmptyState title={t("now.emptyTitle")} body={t("now.emptyBody")} />
            <div className="home-now-actions">
              <Button type="button" onClick={() => setScreen({ kind: "clock" })}>
                {t("now.openClock")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setScreen({ kind: "trainers" })}
              >
                {t("now.openTrainers")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setScreen({ kind: "events" })}
              >
                {t("now.toEvents")}
              </Button>
            </div>
          </article>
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
                  onCta={() => setScreen({ kind: "events", eventId: ev.id })}
                />
              ))}
            </div>
          )}
          <p className="home-section-footer">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setScreen({ kind: "myEvents" })}
            >
              {t("myEvents.open")}
            </Button>
          </p>
        </section>

        <section className="home-section">
          <p className="home-section-label">{t("home.ratingTitle")}</p>
          {myRating ? (
            <article className="home-card">
              <p className="home-rating-value">
                {myRating.rating}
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
              <Button
                type="button"
                variant="ghost"
                onClick={() => setScreen({ kind: "rating" })}
              >
                {t("home.openRating")}
              </Button>
            </article>
          ) : (
            <p className="muted">{t("home.ratingEmpty")}</p>
          )}
        </section>

        <section className="home-section">
          <p className="home-section-label">{t("home.resultsTitle")}</p>
          {recent ? (
            <article className="home-card">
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
                onClick={() => setScreen({ kind: "myEvents", tab: "past" })}
              >
                {t("home.resultsAllPast")}
              </Button>
            </article>
          ) : (
            <p className="muted">{t("home.resultsEmpty")}</p>
          )}
        </section>

        <section className="home-section">
          <p className="home-section-label">{t("home.announcementsTitle")}</p>
          {home.sections.announcements.length === 0 ? (
            <p className="muted">{t("home.announcementsEmpty")}</p>
          ) : (
            <article className="home-card">
              <ul className="event-list">
                {home.sections.announcements.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      className="linkish"
                      onClick={() =>
                        setScreen({
                          kind: "announcements",
                          announcementId: row.id,
                        })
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
                onClick={() => setScreen({ kind: "announcements" })}
              >
                {t("home.announcementsMore")}
              </Button>
            </article>
          )}
        </section>
      </section>

      <TabBar
        active="home"
        onChange={(id) => {
          if (id === "home") setScreen({ kind: "home" });
          else if (id === "events") setScreen({ kind: "events" });
          else if (id === "rating") setScreen({ kind: "rating" });
          else setScreen({ kind: "profile" });
        }}
      />
    </div>
  );
}
