import { useState } from "react";
import { t, type MessageKey } from "@lcc/i18n";
import type { AdminSessionResponse } from "@lcc/contracts";
import { BrandMark, Button } from "@lcc/ui";
import { ApplicationsPage } from "../applications/ApplicationsPage.js";
import {
  DashboardPage,
  type DashboardNavigateHint,
} from "../dashboard/DashboardPage.js";
import { InvitesPage } from "../invites/InvitesPage.js";
import { LeadsPage } from "../leads/LeadsPage.js";
import { MembersPage } from "../members/MembersPage.js";
import { EventsPage } from "../events/EventsPage.js";
import { RatingPage } from "../rating/RatingPage.js";
import { ResultsPage } from "../results/ResultsPage.js";
import { VenuesPage } from "../venues/VenuesPage.js";
import { ContentPage } from "../content/ContentPage.js";
import { AuditSettingsPage } from "../audit/AuditSettingsPage.js";

type NavKey =
  | "dashboard"
  | "applications"
  | "leads"
  | "members"
  | "invites"
  | "venues"
  | "events"
  | "results"
  | "rating"
  | "content"
  | "audit";

const NAV: {
  key: NavKey;
  label: MessageKey;
  ready?: boolean;
  superadminOnly?: boolean;
}[] = [
  { key: "dashboard", label: "admin.navDashboard", ready: true },
  { key: "applications", label: "admin.navApplications", ready: true },
  { key: "leads", label: "admin.navLeads", ready: true },
  { key: "members", label: "admin.navMembers", ready: true },
  { key: "invites", label: "admin.navInvites", ready: true },
  { key: "venues", label: "admin.navVenues", ready: true },
  { key: "events", label: "admin.navEvents", ready: true },
  { key: "results", label: "admin.navResults", ready: true },
  { key: "rating", label: "admin.navRating", ready: true },
  { key: "content", label: "admin.navContent", ready: true },
  { key: "audit", label: "admin.navAudit", ready: true, superadminOnly: true },
];

function isGlobalAdmin(session: AdminSessionResponse): boolean {
  return session.roles.some(
    (r) => r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin"),
  );
}

function isSuperadmin(session: AdminSessionResponse): boolean {
  return session.roles.some((r) => r.scopeType === "global" && r.role === "superadmin");
}

export function AdminShell({
  session,
  onSignOut,
}: {
  session: AdminSessionResponse;
  onSignOut: () => void;
}) {
  const [section, setSection] = useState<NavKey>("dashboard");
  const [resultsEventId, setResultsEventId] = useState<string | undefined>();
  const [eventsFocusId, setEventsFocusId] = useState<string | undefined>();
  const admin = isGlobalAdmin(session);
  const superadmin = isSuperadmin(session);
  const navItems = (
    admin
      ? NAV
      : NAV.filter(
          (item) =>
            item.key === "dashboard" || item.key === "events" || item.key === "results",
        )
  ).filter((item) => !item.superadminOnly || superadmin);

  function onDashboardNavigate(hint: DashboardNavigateHint, eventId?: string) {
    if (hint === "applications") {
      setSection("applications");
      return;
    }
    if (hint === "leads") {
      setSection("leads");
      return;
    }
    if (hint === "results") {
      setResultsEventId(eventId);
      setSection("results");
      return;
    }
    if (hint === "events") {
      setEventsFocusId(eventId);
      setSection("events");
    }
  }

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="admin-header__brand">
          <BrandMark showWordmark={false} />
          <div>
            <p className="eyebrow">{t("brand.name")}</p>
            <h1>{t("admin.shellTitle")}</h1>
          </div>
        </div>
        <Button type="button" variant="secondary" onClick={onSignOut}>
          {t("actions.signOut")}
        </Button>
      </header>
      <div className="admin-layout">
        <nav aria-label={t("admin.title")} className="admin-nav">
          <ul>
            {navItems.map((item) => (
              <li key={item.key}>
                <button
                  type="button"
                  disabled={!item.ready}
                  title={item.ready ? undefined : t("admin.navSoon")}
                  aria-current={section === item.key ? "page" : undefined}
                  onClick={() => item.ready && setSection(item.key)}
                >
                  {t(item.label)}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <section className="admin-main">
          <p className="muted">
            {session.userId.slice(0, 8)}… ·{" "}
            {session.roles.map((r) => r.role).join(", ") || "—"}
          </p>
          {section === "dashboard" ? (
            <DashboardPage onNavigate={onDashboardNavigate} />
          ) : section === "invites" ? (
            <InvitesPage />
          ) : section === "applications" ? (
            <ApplicationsPage />
          ) : section === "leads" ? (
            <LeadsPage />
          ) : section === "venues" ? (
            <VenuesPage />
          ) : section === "members" ? (
            <MembersPage superadmin={superadmin} />
          ) : section === "events" ? (
            <EventsPage focusEventId={eventsFocusId} />
          ) : section === "results" ? (
            <ResultsPage initialEventId={resultsEventId} />
          ) : section === "rating" ? (
            <RatingPage />
          ) : section === "content" ? (
            <ContentPage />
          ) : section === "audit" ? (
            <AuditSettingsPage />
          ) : (
            <p className="muted">{t("admin.navSoon")}</p>
          )}
        </section>
      </div>
    </div>
  );
}
