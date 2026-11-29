import { useCallback, useEffect, useState } from "react";
import { t, formatDateTime } from "@lcc/i18n";
import type { HomeResponse } from "@lcc/contracts";
import { BrandMark, Button, EmptyState, EventCard, WdlBar } from "@lcc/ui";
import { ClockScreen } from "../clock/ClockScreen.js";
import type { ClockState } from "../clock/clock-machine.js";
import { EventsScreen } from "../events/EventsScreen.js";
import { MyEventsScreen } from "../events/MyEventsScreen.js";
import { NotificationsScreen } from "../notifications/NotificationsScreen.js";
import { listNotifications } from "../notifications/api.js";
import { ProfileScreen } from "../profile/ProfileScreen.js";
import { RatingScreen } from "../rating/RatingScreen.js";
import { formatRatingDelta } from "../rating/format.js";
import { logoutSession } from "../auth/api.js";
import {
  enableWebPush,
  isPwaStandalone,
  isPushSupported,
} from "../../platform/pwa/push.js";
import { AnnouncementsScreen } from "./AnnouncementsScreen.js";
import { coverFromFileId } from "../events/api.js";
import { fileUrl } from "../catalog/api.js";
import { fetchHome } from "./api.js";
import { fetchNotificationPrefs, patchNotificationPrefs } from "./prefs-api.js";

type Phase =
  | { kind: "loading" }
  | { kind: "ready"; home: HomeResponse }
  | { kind: "error"; message: string };

type Screen =
  | { kind: "home" }
  | { kind: "events"; eventId?: string }
  | { kind: "myEvents" }
  | { kind: "inbox" }
  | { kind: "profile" }
  | { kind: "rating" }
  | { kind: "announcements"; announcementId?: string }
  | { kind: "clock" };

export function HomeScreen({ selfUserId = null }: { selfUserId?: string | null }) {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [toast, setToast] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>({ kind: "home" });
  const [eventReminders, setEventReminders] = useState(true);
  const [webPushPref, setWebPushPref] = useState(true);
  const [pushDeviceOn, setPushDeviceOn] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [clockSession, setClockSession] = useState<ClockState | null>(null);
  const onClockSessionChange = useCallback((s: ClockState) => {
    setClockSession(s);
  }, []);

  useEffect(() => {
    void (async () => {
      const res = await fetchHome();
      if (!res.ok) {
        setPhase({
          kind: "error",
          message: res.network ? t("states.offlineBody") : t("states.errorBody"),
        });
        return;
      }
      setPhase({ kind: "ready", home: res.data });
      const [prefs, inbox] = await Promise.all([
        fetchNotificationPrefs(),
        listNotifications(),
      ]);
      if (prefs.ok) {
        setEventReminders(prefs.data.eventReminders);
        setWebPushPref(prefs.data.webPush !== false);
      }
      if (inbox.ok) setUnreadCount(inbox.data.unreadCount);
      if (isPushSupported()) {
        void navigator.serviceWorker.ready
          .then((reg) => reg.pushManager.getSubscription())
          .then((sub) => setPushDeviceOn(Boolean(sub)))
          .catch(() => setPushDeviceOn(false));
      }
    })();
  }, []);

  if (screen.kind === "events") {
    return (
      <EventsScreen
        initialEventId={screen.eventId}
        onHome={() => setScreen({ kind: "home" })}
        onProfile={() => setScreen({ kind: "profile" })}
        onRating={() => setScreen({ kind: "rating" })}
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
    return <MyEventsScreen onBack={() => setScreen({ kind: "home" })} />;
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
      />
    );
  }

  if (screen.kind === "profile") {
    return (
      <ProfileScreen
        onHome={() => setScreen({ kind: "home" })}
        onEvents={() => setScreen({ kind: "events" })}
        onRating={() => setScreen({ kind: "rating" })}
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
  const next = home.sections.nextEvent;
  const myRating = home.sections.myRating;
  const recent = home.sections.recentResults;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">{t("brand.name")}</p>
          <h1>{t("home.greeting", { name: home.displayName })}</h1>
          <p className="muted">
            {t("home.numberLabel")}: {home.membershipNumber} · {statusLabel}
          </p>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label={t("a11y.notifications")}
          onClick={() => setScreen({ kind: "inbox" })}
        >
          ●{unreadCount > 0 ? ` ${unreadCount}` : ""}
        </button>
      </header>

      {toast ? <p className="muted">{toast}</p> : null}
      {webPushPref && isPushSupported() && !pushDeviceOn ? (
        <section className="home-push-banner">
          <h2>{t("inbox.pushBannerTitle")}</h2>
          <p className="muted">{t("inbox.pushBannerBody")}</p>
          {isPwaStandalone() ? (
            <Button
              type="button"
              onClick={() => {
                void enableWebPush().then((res) => {
                  if (res.ok) {
                    setPushDeviceOn(true);
                    setToast(t("inbox.pushBannerDone"));
                    return;
                  }
                  if (res.reason === "denied") {
                    setToast(t("notificationPrefs.webPushDenied"));
                    return;
                  }
                  if (res.reason === "not_standalone") {
                    setToast(t("inbox.pushBannerNeedInstall"));
                    return;
                  }
                  setToast(t("notificationPrefs.webPushError"));
                });
              }}
            >
              {t("inbox.pushBannerCta")}
            </Button>
          ) : (
            <p className="muted">{t("inbox.pushBannerNeedInstall")}</p>
          )}
        </section>
      ) : null}

      <section className="home-sections">
        <article className="home-now">
          <h2>{t("now.title")}</h2>
          <EmptyState title={t("now.emptyTitle")} body={t("now.emptyBody")} />
          <div className="home-now-actions">
            <Button type="button" onClick={() => setScreen({ kind: "clock" })}>
              {t("now.openClock")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setScreen({ kind: "events" })}
            >
              {t("now.toEvents")}
            </Button>
          </div>
        </article>
        <article>
          <h2>{t("home.nextEventTitle")}</h2>
          {next ? (
            <EventCard
              title={next.title}
              placeLine={next.venueName ?? next.regulation}
              dateLine={formatDateTime(next.startAt)}
              hostName={next.regulation}
              coverUrl={coverFromFileId(next.coverFileId)}
              avatars={next.participantsPreview.map((p) => ({
                name: p.displayName,
                src: fileUrl(p.avatarUrl) ?? undefined,
              }))}
              ctaLabel={t("events.openDetail")}
              onCta={() => setScreen({ kind: "events", eventId: next.id })}
            />
          ) : (
            <p className="muted">{t("home.nextEventEmpty")}</p>
          )}
          <p>
            <button type="button" onClick={() => setScreen({ kind: "myEvents" })}>
              {t("myEvents.open")}
            </button>
          </p>
        </article>
        <article>
          <h2>{t("home.ratingTitle")}</h2>
          {myRating ? (
            <>
              <p>
                <strong>{myRating.rating}</strong>
                {" · Δ "}
                {formatRatingDelta(myRating.delta)}
                {myRating.provisional ? ` · ${t("home.ratingProvisional")}` : ""}
              </p>
              <WdlBar
                wins={myRating.wins}
                draws={myRating.draws}
                losses={myRating.losses}
              />
              <p>
                <button type="button" onClick={() => setScreen({ kind: "rating" })}>
                  {t("clubRating.openTable")}
                </button>
              </p>
            </>
          ) : (
            <p className="muted">{t("home.ratingEmpty")}</p>
          )}
        </article>
        <article>
          <h2>{t("home.resultsTitle")}</h2>
          {recent ? (
            <>
              <p>
                <strong>{recent.title}</strong>
                <span className="muted">
                  {" · "}
                  {formatDateTime(recent.startAt)}
                </span>
              </p>
              <ul className="event-list">
                {recent.top.map((row, idx) => (
                  <li key={`${row.place}-${idx}`}>
                    {t("home.resultsPlace", {
                      place: row.place,
                      name: row.displayName,
                      points: row.points,
                    })}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="muted">{t("home.resultsEmpty")}</p>
          )}
        </article>
        <article>
          <h2>{t("home.announcementsTitle")}</h2>
          {home.sections.announcements.length === 0 ? (
            <p className="muted">{t("home.announcementsEmpty")}</p>
          ) : (
            <>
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
            </>
          )}
        </article>
        <article>
          <h2>{t("notificationPrefs.title")}</h2>
          <label>
            <input
              type="checkbox"
              checked={eventReminders}
              onChange={(e) => {
                const nextPref = e.target.checked;
                setEventReminders(nextPref);
                void patchNotificationPrefs({ eventReminders: nextPref }).then(
                  (res) => {
                    if (!res.ok) {
                      setEventReminders(!nextPref);
                      setToast(t("notificationPrefs.saveError"));
                    }
                  },
                );
              }}
            />{" "}
            {t("notificationPrefs.eventReminders")}
          </label>
          <label>
            <input
              type="checkbox"
              checked={webPushPref}
              onChange={(e) => {
                const nextPref = e.target.checked;
                setWebPushPref(nextPref);
                void patchNotificationPrefs({ webPush: nextPref }).then((res) => {
                  if (!res.ok) {
                    setWebPushPref(!nextPref);
                    setToast(t("notificationPrefs.saveError"));
                  }
                });
              }}
            />{" "}
            {t("notificationPrefs.webPush")}
          </label>
        </article>
      </section>

      <nav className="bottom-nav" aria-label={t("a11y.mainNav")}>
        <button type="button" aria-current="page">
          {t("nav.home")}
        </button>
        <button type="button" onClick={() => setScreen({ kind: "events" })}>
          {t("nav.events")}
        </button>
        <button type="button" onClick={() => setScreen({ kind: "rating" })}>
          {t("nav.rating")}
        </button>
        <button type="button" onClick={() => setScreen({ kind: "profile" })}>
          {t("nav.profile")}
        </button>
      </nav>

      <p className="muted" style={{ marginTop: "1rem" }}>
        <Button
          type="button"
          onClick={() => {
            void logoutSession().then(() => window.location.reload());
          }}
        >
          {t("actions.signOut")}
        </Button>
      </p>
    </div>
  );
}
