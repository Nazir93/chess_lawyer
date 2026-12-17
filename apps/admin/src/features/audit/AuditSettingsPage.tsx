import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import { SelectMenu } from "@lcc/ui";
import type {
  AdminRoleItem,
  AuditLogItem,
  BusinessRuleItem,
  ErasureRequestItem,
} from "@lcc/contracts";
import { MemberPicker } from "../members/MemberPicker.js";
import {
  assignRole,
  listAudit,
  listBusinessRules,
  listErasureRequests,
  listRoles,
  patchBusinessRule,
  patchErasureRequest,
  revokeRole,
} from "./api.js";
import {
  BusinessRuleEditor,
  businessRuleSummary,
  businessRuleTitle,
} from "./BusinessRuleEditor.js";
import {
  auditActionLabel,
  auditEntityLabel,
  erasureStatusLabel,
} from "./audit-labels.js";

type Tab = "journal" | "roles" | "settings" | "erasure";

const JOURNAL_ACTIONS = [
  "",
  "ROLE_ASSIGN",
  "ROLE_REVOKE",
  "SETTINGS_UPDATE",
  "MEMBER_EXPORT",
  "ERASURE_STATUS",
  "MEMBERSHIP_SUSPEND",
  "MEMBERSHIP_TERMINATE",
  "MEMBERSHIP_RESTORE",
  "ADMIN_SIGN_IN",
  "ADMIN_SIGN_OUT",
  "AUDIT_READ",
  "INVITE_ISSUE",
  "EVENT_PUBLISH",
  "EVENT_CANCEL",
  "BROADCAST_SEND",
  "CHECKIN",
  "REGISTRATION_CREATE",
  "REGISTRATION_CANCEL",
  "ADMIN_MFA_FAIL",
  "ADMIN_MFA_ENROLL",
] as const;

export function AuditSettingsPage({
  initialTab = "journal",
  onTabChange,
}: {
  initialTab?: Tab;
  onTabChange?: (tab: Tab) => void;
} = {}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [roles, setRoles] = useState<AdminRoleItem[]>([]);
  const [rules, setRules] = useState<BusinessRuleItem[]>([]);
  const [erasures, setErasures] = useState<ErasureRequestItem[]>([]);
  const [journalLoading, setJournalLoading] = useState(initialTab === "journal");
  const [journalLoaded, setJournalLoaded] = useState(false);
  const [roleUserId, setRoleUserId] = useState("");
  const [roleKind, setRoleKind] = useState<"admin" | "superadmin">("admin");
  const [editCode, setEditCode] = useState<string | null>(null);
  const [editRuleValue, setEditRuleValue] = useState<unknown>(null);
  const [filterAction, setFilterAction] = useState("");
  const [filterActorId, setFilterActorId] = useState("");
  const [filterEntityType, setFilterEntityType] = useState("");
  const [filterEntityId, setFilterEntityId] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  function selectTab(next: Tab) {
    setTab(next);
    onTabChange?.(next);
  }

  async function loadJournal(reset = false) {
    setError(null);
    setJournalLoading(true);
    try {
      const res = await listAudit({
        limit: 50,
        cursor: reset ? null : cursor,
        action: filterAction || undefined,
        actorId: filterActorId.trim() || undefined,
        entityType: filterEntityType.trim() || undefined,
        entityId: filterEntityId.trim() || undefined,
        from: filterFrom ? new Date(`${filterFrom}T00:00:00`).toISOString() : undefined,
        to: filterTo ? new Date(`${filterTo}T23:59:59`).toISOString() : undefined,
      });
      if (!res.ok) {
        setError(
          res.status === 403 ? t("admin.auditForbidden") : t("admin.auditLoadError"),
        );
        if (reset) setLogs([]);
        return;
      }
      setLogs((prev) => (reset ? res.data.items : [...prev, ...res.data.items]));
      setCursor(res.data.nextCursor);
      setJournalLoaded(true);
    } finally {
      setJournalLoading(false);
    }
  }

  async function loadRoles() {
    setError(null);
    const res = await listRoles();
    if (!res.ok) {
      setError(t("admin.auditLoadError"));
      return;
    }
    setRoles(res.data.items);
  }

  async function loadRules() {
    setError(null);
    const res = await listBusinessRules();
    if (!res.ok) {
      setError(t("admin.auditLoadError"));
      return;
    }
    setRules(res.data.items);
  }

  async function loadErasure() {
    setError(null);
    const res = await listErasureRequests();
    if (!res.ok) {
      setError(t("admin.auditLoadError"));
      return;
    }
    setErasures(res.data.items);
  }

  useEffect(() => {
    if (tab === "journal") void loadJournal(true);
    if (tab === "roles") void loadRoles();
    if (tab === "settings") void loadRules();
    if (tab === "erasure") void loadErasure();
  }, [tab]);

  return (
    <div className="admin-panel">
      {error ? <p className="error">{error}</p> : null}
      <div className="admin-filters admin-tabs">
        {(
          [
            ["journal", "admin.auditTabJournal"],
            ["roles", "admin.auditTabRoles"],
            ["settings", "admin.auditTabSettings"],
            ["erasure", "admin.auditTabErasure"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-current={tab === key ? "page" : undefined}
            onClick={() => selectTab(key)}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {tab === "journal" ? (
        <div className="stack">
          <form
            className="admin-form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              setCursor(null);
              void loadJournal(true);
            }}
          >
            <label>
              {t("admin.auditFilterAction")}
              <SelectMenu
                value={filterAction}
                onValueChange={setFilterAction}
                options={JOURNAL_ACTIONS.map((action) => ({
                  value: action,
                  label: action ? auditActionLabel(action) : t("admin.auditFilterAll"),
                }))}
              />
            </label>
            <label>
              {t("admin.auditFilterFrom")}
              <input
                type="date"
                value={filterFrom}
                onChange={(e) => setFilterFrom(e.target.value)}
              />
            </label>
            <label>
              {t("admin.auditFilterTo")}
              <input
                type="date"
                value={filterTo}
                onChange={(e) => setFilterTo(e.target.value)}
              />
            </label>
            <label>
              {t("admin.auditFilterActor")}
              <input
                value={filterActorId}
                onChange={(e) => setFilterActorId(e.target.value)}
              />
            </label>
            <label>
              {t("admin.auditFilterEntityType")}
              <input
                value={filterEntityType}
                onChange={(e) => setFilterEntityType(e.target.value)}
              />
            </label>
            <label>
              {t("admin.auditFilterEntityId")}
              <input
                value={filterEntityId}
                onChange={(e) => setFilterEntityId(e.target.value)}
              />
            </label>
            <button type="submit" disabled={journalLoading}>
              {t("admin.auditFilterApply")}
            </button>
          </form>
          {journalLoading && logs.length === 0 ? (
            <p className="muted">{t("a11y.loading")}</p>
          ) : null}
          {journalLoaded && !journalLoading && !error && logs.length === 0 ? (
            <p className="muted">{t("admin.auditJournalEmpty")}</p>
          ) : null}
          <ul className="event-list">
            {logs.map((row) => (
              <li key={row.id}>
                <strong>{auditActionLabel(row.action)}</strong> ·{" "}
                {auditEntityLabel(row.entityType)}
                {row.entityId ? ` · ${row.entityId.slice(0, 8)}` : ""} ·{" "}
                {new Date(row.createdAt).toLocaleString("ru-RU")}
                <p className="muted">
                  {row.actorLabel ??
                    (row.actorId
                      ? t("admin.auditActorFallback", {
                          id: row.actorId.slice(0, 8),
                        })
                      : "—")}
                  {row.reason ? ` · ${row.reason}` : ""}
                </p>
              </li>
            ))}
          </ul>
          {cursor ? (
            <button
              type="button"
              disabled={journalLoading}
              onClick={() => void loadJournal(false)}
            >
              {t("admin.auditLoadMore")}
            </button>
          ) : null}
        </div>
      ) : null}

      {tab === "roles" ? (
        <div className="stack">
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (!roleUserId.trim()) return;
              void assignRole({ userId: roleUserId, role: roleKind }).then((res) => {
                if (!res.ok) setError(t("admin.auditActionError"));
                else {
                  setRoleUserId("");
                  void loadRoles();
                }
              });
            }}
          >
            <MemberPicker
              label={t("admin.auditRoleUserId")}
              value={roleUserId}
              onChange={(id) => setRoleUserId(id)}
              valueKind="userId"
            />
            <label>
              {t("admin.auditRoleKind")}
              <SelectMenu
                value={roleKind}
                onValueChange={(v) => setRoleKind(v as "admin" | "superadmin")}
                options={[
                  { value: "admin", label: t("admin.auditRoleAdmin") },
                  { value: "superadmin", label: t("admin.auditRoleSuperadmin") },
                ]}
              />
            </label>
            <button type="submit" disabled={!roleUserId}>
              {t("admin.auditRoleAssign")}
            </button>
          </form>
          <ul className="event-list">
            {roles.map((r) => (
              <li key={r.id}>
                {r.displayName || r.userId} ·{" "}
                {r.role === "superadmin"
                  ? t("admin.auditRoleSuperadmin")
                  : t("admin.auditRoleAdmin")}
                <button
                  type="button"
                  onClick={() => {
                    void revokeRole(r.id).then((res) => {
                      if (!res.ok) setError(t("admin.auditActionError"));
                      else void loadRoles();
                    });
                  }}
                >
                  {t("admin.auditRoleRevoke")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === "settings" ? (
        <div className="stack">
          <p className="muted">{t("admin.auditBackupNote")}</p>
          {editCode ? (
            <BusinessRuleEditor
              code={editCode}
              value={editRuleValue}
              onCancel={() => {
                setEditCode(null);
                setEditRuleValue(null);
              }}
              onSave={async (value) => {
                const res = await patchBusinessRule(editCode, value);
                if (!res.ok) {
                  setError(t("admin.auditActionError"));
                  throw new Error("patch failed");
                }
                setEditCode(null);
                setEditRuleValue(null);
                await loadRules();
              }}
            />
          ) : (
            <ul className="event-list">
              {rules.map((r) => (
                <li key={r.code}>
                  <strong>{businessRuleTitle(r.code)}</strong>
                  <p className="muted">{businessRuleSummary(r.code, r.value)}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditCode(r.code);
                      setEditRuleValue(r.value);
                    }}
                  >
                    {t("admin.auditRuleEdit")}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {tab === "erasure" ? (
        <div className="stack">
          <p className="muted">{t("admin.auditErasureHint")}</p>
          {erasures.length === 0 ? (
            <p className="muted">{t("admin.auditErasureEmpty")}</p>
          ) : (
            <ul className="event-list">
              {erasures.map((row) => (
                <li key={row.id}>
                  <strong>{row.displayName || row.userId.slice(0, 8)}</strong>
                  {row.membershipNumber ? ` · ${row.membershipNumber}` : ""} ·{" "}
                  {erasureStatusLabel(row.status)} · {t("admin.auditErasureDue")}:{" "}
                  {new Date(row.dueAt).toLocaleDateString("ru-RU")}
                  <div className="row-actions">
                    {row.status === "requested" ? (
                      <button
                        type="button"
                        onClick={() => {
                          void patchErasureRequest(row.id, {
                            status: "in_progress",
                          }).then((res) => {
                            if (!res.ok) setError(t("admin.auditActionError"));
                            else void loadErasure();
                          });
                        }}
                      >
                        {t("admin.auditErasureStart")}
                      </button>
                    ) : null}
                    {row.status === "in_progress" ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (!window.confirm(t("admin.auditErasureDoneConfirm"))) {
                            return;
                          }
                          void patchErasureRequest(row.id, { status: "done" }).then(
                            (res) => {
                              if (!res.ok) setError(t("admin.auditActionError"));
                              else void loadErasure();
                            },
                          );
                        }}
                      >
                        {t("admin.auditErasureDone")}
                      </button>
                    ) : null}
                    {row.status === "requested" || row.status === "in_progress" ? (
                      <button
                        type="button"
                        onClick={() => {
                          const reason = window.prompt(
                            t("admin.auditErasureRejectReason"),
                          );
                          if (!reason) return;
                          void patchErasureRequest(row.id, {
                            status: "rejected",
                            rejectReason: reason,
                          }).then((res) => {
                            if (!res.ok) setError(t("admin.auditActionError"));
                            else void loadErasure();
                          });
                        }}
                      >
                        {t("admin.auditErasureReject")}
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
