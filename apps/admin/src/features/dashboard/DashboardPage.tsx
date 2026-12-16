import { useEffect, useState } from "react";
import { formatDateTime, t } from "@lcc/i18n";
import type { AdminDashboardAction, AdminDashboardResponse } from "@lcc/contracts";
import { fetchAdminDashboard } from "./api.js";

export type DashboardNavigateHint =
  "applications" | "leads" | "results" | "events" | "members";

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
      <h2>{t("admin.dashboardTitle")}</h2>
      {loading ? <p className="muted">…</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {data?.kpis ? (
        <div
          className="dashboard-kpis"
          role="group"
          aria-label={t("admin.dashboardTitle")}
        >
          <Kpi
            label={t("admin.dashboardKpiMembers")}
            value={data.kpis.activeMembers}
            onClick={() => onNavigate("members")}
          />
          <Kpi
            label={t("admin.dashboardKpiApplications")}
            value={data.kpis.applicationsInReview}
            onClick={() => onNavigate("applications")}
          />
          <Kpi
            label={t("admin.dashboardKpiUpcoming")}
            value={data.kpis.upcomingEvents}
            onClick={() => onNavigate("events")}
          />
          <Kpi
            label={t("admin.dashboardKpiRegistrations")}
            value={data.kpis.openRegistrations}
            onClick={() => onNavigate("events")}
          />
          <Kpi
            label={t("admin.dashboardKpiQueue")}
            value={data.kpis.actionQueueSize}
            onClick={() => {
              const first = data.actions[0];
              if (first) openAction(first);
            }}
          />
        </div>
      ) : null}
      {data ? (
        <>
          <section className="dashboard-panel">
            <h3>{t("admin.dashboardActionsTitle")}</h3>
            {data.actions.length === 0 ? (
              <p className="muted">{t("admin.dashboardEmptyActions")}</p>
            ) : (
              <ul className="dashboard-actions">
                {data.actions.map((a) => (
                  <li key={`${a.kind}:${a.id}`}>
                    <button type="button" onClick={() => openAction(a)}>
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
          <section className="dashboard-panel">
            <h3>{t("admin.dashboardUpcomingTitle")}</h3>
            {data.upcomingEvents.length === 0 ? (
              <p className="muted">{t("admin.dashboardEmptyUpcoming")}</p>
            ) : (
              <ul className="dashboard-actions">
                {data.upcomingEvents.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => onNavigate("events", e.id)}>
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
        </>
      ) : null}
    </div>
  );
}

function Kpi({
  label,
  value,
  onClick,
}: {
  label: string;
  value: number;
  onClick?: () => void;
}) {
  if (onClick) {
    return (
      <button
        type="button"
        className="dashboard-kpi dashboard-kpi--link"
        onClick={onClick}
      >
        <p className="muted">{label}</p>
        <p className="dashboard-kpi-value">{value}</p>
      </button>
    );
  }
  return (
    <div className="dashboard-kpi">
      <p className="muted">{label}</p>
      <p className="dashboard-kpi-value">{value}</p>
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
