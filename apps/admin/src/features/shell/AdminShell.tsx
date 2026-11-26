import { useState } from "react";
import { t, type MessageKey } from "@lcc/i18n";
import type { AdminSessionResponse } from "@lcc/contracts";
import { ApplicationsPage } from "../applications/ApplicationsPage.js";
import { InvitesPage } from "../invites/InvitesPage.js";

type NavKey =
  | "applications"
  | "members"
  | "invites"
  | "events"
  | "results"
  | "content"
  | "audit"
  | "settings";

const NAV: { key: NavKey; label: MessageKey; ready?: boolean }[] = [
  { key: "applications", label: "admin.navApplications", ready: true },
  { key: "members", label: "admin.navMembers" },
  { key: "invites", label: "admin.navInvites", ready: true },
  { key: "events", label: "admin.navEvents" },
  { key: "results", label: "admin.navResults" },
  { key: "content", label: "admin.navContent" },
  { key: "audit", label: "admin.navAudit" },
  { key: "settings", label: "admin.navSettings" },
];

export function AdminShell({
  session,
  onSignOut,
}: {
  session: AdminSessionResponse;
  onSignOut: () => void;
}) {
  const [section, setSection] = useState<NavKey>("invites");

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div>
          <p className="eyebrow">{t("brand.name")}</p>
          <h1>{t("admin.shellTitle")}</h1>
        </div>
        <button type="button" onClick={onSignOut}>
          {t("actions.signOut")}
        </button>
      </header>
      <div className="admin-layout">
        <nav aria-label={t("admin.title")} className="admin-nav">
          <ul>
            {NAV.map((item) => (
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
          {section === "invites" ? (
            <InvitesPage />
          ) : section === "applications" ? (
            <ApplicationsPage />
          ) : (
            <p className="muted">{t("admin.navSoon")}</p>
          )}
        </section>
      </div>
    </div>
  );
}
