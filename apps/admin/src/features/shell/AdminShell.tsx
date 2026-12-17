import { useEffect, useState } from "react";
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
import { fetchAdminDashboard } from "../dashboard/api.js";
import {
  clampNavSection,
  parseLocationHashFromString,
  type AdminNavKey,
  type AuditTab,
} from "./admin-location.js";

type NavKey = AdminNavKey;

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

function parseLocationHash(): {
  section: NavKey;
  focusId?: string;
  auditTab?: AuditTab;
} {
  return parseLocationHashFromString(window.location.hash);
}

function hashFor(
  section: NavKey,
  opts?: { focusId?: string; auditTab?: AuditTab },
): string {
  if (section === "audit" && opts?.auditTab && opts.auditTab !== "journal") {
    return `#/${section}/${opts.auditTab}`;
  }
  if (opts?.focusId) return `#/${section}/${opts.focusId}`;
  return `#/${section}`;
}

function isGlobalAdmin(session: AdminSessionResponse): boolean {
  return session.roles.some(
    (r) => r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin"),
  );
}

function isSuperadmin(session: AdminSessionResponse): boolean {
  return session.roles.some((r) => r.scopeType === "global" && r.role === "superadmin");
}

function roleLabel(session: AdminSessionResponse): string {
  if (isSuperadmin(session)) return t("admin.auditRoleSuperadmin");
  if (isGlobalAdmin(session)) return t("admin.auditRoleAdmin");
  return session.roles.map((r) => r.role).join(", ") || "—";
}

export function AdminShell({
  session,
  onSignOut,
}: {
  session: AdminSessionResponse;
  onSignOut: () => void;
}) {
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
  const allowedNav = new Set(navItems.map((item) => item.key));
  const initialRaw = parseLocationHash();
  const initialSection = clampNavSection(initialRaw.section, allowedNav);
  const [section, setSection] = useState<NavKey>(initialSection);
  const [resultsEventId, setResultsEventId] = useState<string | undefined>(
    initialSection === "results" ? initialRaw.focusId : undefined,
  );
  const [eventsFocusId, setEventsFocusId] = useState<string | undefined>(
    initialSection === "events" ? initialRaw.focusId : undefined,
  );
  const [membersFocusId, setMembersFocusId] = useState<string | undefined>(
    initialSection === "members" ? initialRaw.focusId : undefined,
  );
  const [auditTab, setAuditTab] = useState<AuditTab>(
    initialSection === "audit" ? (initialRaw.auditTab ?? "journal") : "journal",
  );
  const [badgeApps, setBadgeApps] = useState(0);
  const [badgeLeads, setBadgeLeads] = useState(0);

  useEffect(() => {
    const onHash = () => {
      const next = parseLocationHash();
      const allowed = new Set(navItems.map((item) => item.key));
      const section = clampNavSection(next.section, allowed);
      setSection(section);
      if (section !== next.section) {
        window.history.replaceState(null, "", hashFor("dashboard"));
      }
      if (section === "events") setEventsFocusId(next.focusId);
      if (section === "results") setResultsEventId(next.focusId);
      if (section === "members") setMembersFocusId(next.focusId);
      if (section === "audit") setAuditTab(next.auditTab ?? "journal");
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    if (!window.location.hash) {
      window.history.replaceState(null, "", hashFor("dashboard"));
    }
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (!admin) return;
    void fetchAdminDashboard().then((res) => {
      if (!res.ok) return;
      setBadgeApps(res.data.kpis?.applicationsInReview ?? 0);
      setBadgeLeads(res.data.actions.filter((a) => a.kind === "lead_new").length);
    });
  }, [admin]);

  function go(next: NavKey, opts?: { focusId?: string; auditTab?: AuditTab }) {
    if (next === "results") setResultsEventId(opts?.focusId);
    if (next === "events") setEventsFocusId(opts?.focusId);
    if (next === "members") setMembersFocusId(opts?.focusId);
    if (next === "audit") setAuditTab(opts?.auditTab ?? "journal");
    setSection(next);
    const target = hashFor(next, opts);
    if (window.location.hash !== target) {
      window.location.hash = target;
    }
  }

  function onDashboardNavigate(hint: DashboardNavigateHint, eventId?: string) {
    if (hint === "applications") {
      go("applications");
      return;
    }
    if (hint === "leads") {
      go("leads");
      return;
    }
    if (hint === "members") {
      go("members");
      return;
    }
    if (hint === "invites") {
      go("invites");
      return;
    }
    if (hint === "content") {
      go("content");
      return;
    }
    if (hint === "results") {
      go("results", { focusId: eventId });
      return;
    }
    if (hint === "events") {
      go("events", { focusId: eventId });
    }
  }

  function badgeFor(key: NavKey): number | null {
    if (key === "applications" && badgeApps > 0) return badgeApps;
    if (key === "leads" && badgeLeads > 0) return badgeLeads;
    return null;
  }

  return (
    <div className="admin-shell">
      <aside className="admin-rail">
        <div className="admin-rail__brand">
          <BrandMark showWordmark={false} />
          <div>
            <p className="admin-rail__meta">{t("brand.meta")}</p>
            <p className="admin-rail__title">{t("admin.shellTitle")}</p>
          </div>
        </div>
        <nav aria-label={t("admin.title")} className="admin-nav">
          <ul>
            {navItems.map((item) => {
              const badge = badgeFor(item.key);
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    disabled={!item.ready}
                    title={item.ready ? undefined : t("admin.navSoon")}
                    aria-current={section === item.key ? "page" : undefined}
                    onClick={() => item.ready && go(item.key)}
                  >
                    <span className="admin-nav__bar" aria-hidden="true" />
                    {t(item.label)}
                    {badge != null ? (
                      <span className="admin-nav__badge" aria-label={String(badge)}>
                        {badge}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="admin-rail__foot">
          <span className="admin-role-chip">{roleLabel(session)}</span>
          <Button type="button" variant="secondary" onClick={onSignOut}>
            {t("actions.signOut")}
          </Button>
        </div>
      </aside>
      <div className="admin-workspace">
        <header className="admin-topbar">
          <div>
            <p className="eyebrow">{t("brand.name")}</p>
            <h1>
              {t(NAV.find((n) => n.key === section)?.label ?? "admin.shellTitle")}
            </h1>
          </div>
        </header>
        <section className="admin-main admin-main--enter">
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
            <MembersPage
              superadmin={superadmin}
              focusMemberId={membersFocusId}
              onMemberFocus={(id) => go("members", { focusId: id })}
              onMemberList={() => go("members")}
            />
          ) : section === "events" ? (
            <EventsPage
              focusEventId={eventsFocusId}
              canManage={admin}
              onEventFocus={(id) => go("events", { focusId: id })}
              onEventList={() => go("events")}
            />
          ) : section === "results" ? (
            <ResultsPage initialEventId={resultsEventId} />
          ) : section === "rating" ? (
            <RatingPage />
          ) : section === "content" ? (
            <ContentPage />
          ) : section === "audit" ? (
            <AuditSettingsPage
              initialTab={auditTab}
              onTabChange={(tab) => go("audit", { auditTab: tab })}
            />
          ) : (
            <p className="muted">{t("admin.navSoon")}</p>
          )}
        </section>
      </div>
    </div>
  );
}
