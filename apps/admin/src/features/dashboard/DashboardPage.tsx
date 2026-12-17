import { useEffect, useState } from "react";
import { formatDateTime, t } from "@lcc/i18n";
import type { AdminDashboardAction, AdminDashboardResponse } from "@lcc/contracts";
import { fetchAdminDashboard } from "./api.js";
import { ClubDeskFlow } from "./ClubDeskFlow.js";
import type { DashboardNavigateHint } from "./dashboard-nav.js";

export type { DashboardNavigateHint };

export function DashboardPage({
  onNavigate,
}: {
  onNavigate: (hint: DashboardNavigateHint, eventId?: string) => void;
}) {
  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      const res = await fetchAdminDashboard();
      if (cancelled) return;
      setLoading(false);
      if (!res.ok) {
        setError(
          res.status === 503
            ? t("admin.dashboardUnavailable")
            : t("admin.dashboardLoadError"),
        );
        return;
      }
      setError(null);
      setData(res.data);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function openAction(action: AdminDashboardAction) {
    if (action.hrefHint === "applications") {
      onNavigate("applications");
      return;
    }
    if (action.hrefHint === "leads") {
      onNavigate("leads");
      return;
    }
    if (action.hrefHint.startsWith("results:")) {
      onNavigate("results", action.hrefHint.slice("results:".length));
    }
  }

  return (
    <div className="dashboard-page admin-panel">
      <header className="dashboard-hero">
        <div>
          <p className="eyebrow">{t("admin.dashboardEyebrow")}</p>
          <h2 className="dashboard-hero__title">{t("admin.dashboardTitle")}</h2>
        </div>
        <nav className="dashboard-quick" aria-label={t("admin.dashboardQuickNav")}>
          <button
            type="button"
            className="dashboard-quick__btn"
            onClick={() => onNavigate("members")}
          >
            {t("admin.navMembers")}
          </button>
          <button
            type="button"
            className="dashboard-quick__btn"
            onClick={() => onNavigate("applications")}
          >
            {t("admin.navApplications")}
          </button>
          <button
            type="button"
            className="dashboard-quick__btn"
            onClick={() => onNavigate("events")}
          >
            {t("admin.navEvents")}
          </button>
          <button
            type="button"
            className="dashboard-quick__btn"
            onClick={() => onNavigate("invites")}
          >
            {t("admin.navInvites")}
          </button>
          <button
            type="button"
            className="dashboard-quick__btn"
            onClick={() => onNavigate("content")}
          >
            {t("admin.navContent")}
          </button>
        </nav>
      </header>

      {loading ? <p className="muted">…</p> : null}
      {error ? <p className="error">{error}</p> : null}

      {data?.kpis ? (
        <ClubDeskFlow kpis={data.kpis} onNavigate={(hint) => onNavigate(hint)} />
      ) : null}

      {data ? (
        <div className="dashboard-layout">
          <section className="dashboard-card" aria-labelledby="dashboard-actions-h">
            <div className="dashboard-card__head">
              <h3 id="dashboard-actions-h">{t("admin.dashboardActionsTitle")}</h3>
            </div>
            {data.actions.length === 0 ? (
              <p className="muted">{t("admin.dashboardEmptyActions")}</p>
            ) : (
              <ul className="dashboard-actions">
                {data.actions.map((a) => (
                  <li key={`${a.kind}:${a.id}`}>
                    <button
                      type="button"
                      className="dashboard-row"
                      onClick={() => openAction(a)}
                    >
                      <span className={`severity-${a.severity}`}>
                        {kindLabel(a.kind)}
                      </span>
                      <strong>{a.title}</strong>
                      <span className="muted">{formatDateTime(a.createdAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="dashboard-card" aria-labelledby="dashboard-upcoming-h">
            <div className="dashboard-card__head">
              <h3 id="dashboard-upcoming-h">{t("admin.dashboardUpcomingTitle")}</h3>
              <button
                type="button"
                className="dashboard-card__link"
                onClick={() => onNavigate("events")}
              >
                {t("admin.dashboardOpenEvents")}
              </button>
            </div>
            {data.upcomingEvents.length === 0 ? (
              <p className="muted">{t("admin.dashboardEmptyUpcoming")}</p>
            ) : (
              <ul className="dashboard-actions">
                {data.upcomingEvents.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      className="dashboard-row"
                      onClick={() => onNavigate("events", e.id)}
                    >
                      <strong>{e.title}</strong>
                      <span className="muted">{formatDateTime(e.startAt)}</span>
                      <span className="muted">
                        {t("admin.dashboardRegistered", {
                          count: e.registeredCount,
                        })}
                        {e.capacity != null ? ` / ${e.capacity}` : ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}

function kindLabel(kind: AdminDashboardAction["kind"]): string {
  switch (kind) {
    case "application_stale":
      return t("admin.dashboardKindApplicationStale");
    case "lead_new":
      return t("admin.dashboardKindLeadNew");
    case "tournament_awaiting_publish":
      return t("admin.dashboardKindTournamentPublish");
    case "tournament_awaiting_submit":
      return t("admin.dashboardKindTournamentSubmit");
    default:
      return kind;
  }
}
