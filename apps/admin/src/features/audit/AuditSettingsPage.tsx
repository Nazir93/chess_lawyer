import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import type {
  AdminRoleItem,
  AuditLogItem,
  BusinessRuleItem,
  ErasureRequestItem,
} from "@lcc/contracts";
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
  "AUDIT_READ",
  "ADMIN_SIGN_IN",
  "ADMIN_SIGN_OUT",
] as const;

export function AuditSettingsPage() {
  const [tab, setTab] = useState<Tab>("journal");
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [roles, setRoles] = useState<AdminRoleItem[]>([]);
  const [rules, setRules] = useState<BusinessRuleItem[]>([]);
  const [erasures, setErasures] = useState<ErasureRequestItem[]>([]);
  const [roleUserId, setRoleUserId] = useState("");
  const [roleKind, setRoleKind] = useState<"admin" | "superadmin">("admin");
  const [editCode, setEditCode] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [filterAction, setFilterAction] = useState("");
  const [filterActorId, setFilterActorId] = useState("");
  const [filterEntityType, setFilterEntityType] = useState("");
  const [filterEntityId, setFilterEntityId] = useState("");

  async function loadJournal(reset = false) {
    setError(null);
    const res = await listAudit({
      limit: 50,
      cursor: reset ? null : cursor,
      action: filterAction || undefined,
      actorId: filterActorId.trim() || undefined,
      entityType: filterEntityType.trim() || undefined,
      entityId: filterEntityId.trim() || undefined,
    });
    if (!res.ok) {
      setError(
        res.status === 403 ? t("admin.auditForbidden") : t("admin.auditLoadError"),
      );
      return;
    }
    setLogs((prev) => (reset ? res.data.items : [...prev, ...res.data.items]));
    setCursor(res.data.nextCursor);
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
      <h2>{t("admin.auditTitle")}</h2>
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
            onClick={() => setTab(key)}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {tab === "journal" ? (
        <div className="stack">
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              setCursor(null);
              void loadJournal(true);
            }}
          >
            <label>
              {t("admin.auditFilterAction")}
              <select
                value={filterAction}
                onChange={(e) => setFilterAction(e.target.value)}
              >
                {JOURNAL_ACTIONS.map((action) => (
                  <option key={action || "all"} value={action}>
                    {action || t("admin.auditFilterAll")}
                  </option>
                ))}
              </select>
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
            <button type="submit">{t("admin.auditFilterApply")}</button>
          </form>
          <ul className="event-list">
            {logs.map((row) => (
              <li key={row.id}>
                <strong>{row.action}</strong> · {row.entityType}
                {row.entityId ? `/${row.entityId}` : ""} ·{" "}
                {new Date(row.createdAt).toLocaleString("ru-RU")}
                <p className="muted">
                  {row.actorId ?? "—"}
                  {row.reason ? ` · ${row.reason}` : ""}
                </p>
              </li>
            ))}
          </ul>
          {cursor ? (
            <button type="button" onClick={() => void loadJournal(false)}>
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
              void assignRole({ userId: roleUserId, role: roleKind }).then((res) => {
                if (!res.ok) setError(t("admin.auditActionError"));
                else void loadRoles();
              });
            }}
          >
            <label>
              {t("admin.auditRoleUserId")}
              <input
                value={roleUserId}
                onChange={(e) => setRoleUserId(e.target.value)}
                required
              />
            </label>
            <label>
              {t("admin.auditRoleKind")}
              <select
                value={roleKind}
                onChange={(e) => setRoleKind(e.target.value as "admin" | "superadmin")}
              >
                <option value="admin">admin</option>
                <option value="superadmin">superadmin</option>
              </select>
            </label>
            <button type="submit">{t("admin.auditRoleAssign")}</button>
          </form>
          <ul className="event-list">
            {roles.map((r) => (
              <li key={r.id}>
                {r.displayName || r.userId} · {r.role}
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
          <ul className="event-list">
            {rules.map((r) => (
              <li key={r.code}>
                <strong>{r.code}</strong>
                <pre>{JSON.stringify(r.value, null, 2)}</pre>
                <button
                  type="button"
                  onClick={() => {
                    setEditCode(r.code);
                    setEditValue(JSON.stringify(r.value, null, 2));
                  }}
                >
                  {t("admin.auditRuleEdit")}
                </button>
              </li>
            ))}
          </ul>
          {editCode ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                let value: unknown;
                try {
                  value = JSON.parse(editValue);
                } catch {
                  setError(t("admin.auditRuleJsonError"));
                  return;
                }
                void patchBusinessRule(editCode, value).then((res) => {
                  if (!res.ok) setError(t("admin.auditActionError"));
                  else {
                    setEditCode(null);
                    void loadRules();
                  }
                });
              }}
            >
              <h3>
                {t("admin.auditRuleEdit")}: {editCode}
              </h3>
              <textarea
                rows={8}
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
              />
              <button type="submit">{t("admin.auditRuleSave")}</button>
            </form>
          ) : null}
        </div>
      ) : null}

      {tab === "erasure" ? (
        <ul className="event-list">
          {erasures.map((row) => (
            <li key={row.id}>
              {row.displayName || row.userId}
              {row.membershipNumber ? ` · ${row.membershipNumber}` : ""} · {row.status}{" "}
              · {t("admin.auditErasureDue")}:{" "}
              {new Date(row.dueAt).toLocaleDateString("ru-RU")}
              <div className="row-actions">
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
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm(t("admin.auditErasureDoneConfirm"))) return;
                    void patchErasureRequest(row.id, { status: "done" }).then((res) => {
                      if (!res.ok) setError(t("admin.auditActionError"));
                      else void loadErasure();
                    });
                  }}
                >
                  {t("admin.auditErasureDone")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const reason = window.prompt(t("admin.auditErasureRejectReason"));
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
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
