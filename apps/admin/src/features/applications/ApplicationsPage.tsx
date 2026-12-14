import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import type { ApplicationDetail, ApplicationListItem } from "@lcc/contracts";
import {
  approveApplication,
  getApplication,
  listApplications,
  needsInfo,
  rejectApplication,
} from "./api.js";

type Filter = "" | "submitted" | "needs_info" | "approved" | "rejected";

function applicationStatusLabel(status: string): string {
  switch (status) {
    case "draft":
      return t("status.application.draft");
    case "submitted":
      return t("status.application.submitted");
    case "needs_info":
      return t("status.application.needs_info");
    case "approved":
      return t("status.application.approved");
    case "rejected":
      return t("status.application.rejected");
    case "withdrawn":
      return t("status.application.withdrawn");
    default:
      return status;
  }
}

export function ApplicationsPage() {
  const [filter, setFilter] = useState<Filter>("");
  const [items, setItems] = useState<ApplicationListItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<ApplicationDetail | null>(null);
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function reload(nextFilter: Filter = filter) {
    setError(null);
    const res = await listApplications(nextFilter || undefined);
    if (!res.ok) {
      setError(t("admin.applicationsLoadError"));
      return;
    }
    setItems(res.data.items);
    setNextCursor(res.data.nextCursor);
  }

  async function loadMore() {
    if (!nextCursor) return;
    setBusy(true);
    setError(null);
    const res = await listApplications(filter || undefined, nextCursor);
    setBusy(false);
    if (!res.ok) {
      setError(t("admin.applicationsLoadError"));
      return;
    }
    setItems((prev) => [...prev, ...res.data.items]);
    setNextCursor(res.data.nextCursor);
  }

  useEffect(() => {
    void reload();
  }, []);

  async function openDetail(id: string) {
    setBusy(true);
    setError(null);
    const res = await getApplication(id);
    setBusy(false);
    if (!res.ok) {
      setError(t("admin.applicationsLoadError"));
      return;
    }
    setDetail(res.data);
    setMessage("");
    setReason("");
  }

  async function runAction(action: "needs_info" | "approve" | "reject") {
    if (!detail) return;
    setBusy(true);
    setError(null);
    let res;
    if (action === "needs_info") {
      res = await needsInfo(detail.id, message);
    } else if (action === "approve") {
      res = await approveApplication(detail.id, reason);
    } else {
      res = await rejectApplication(detail.id, reason);
    }
    setBusy(false);
    if (!res.ok) {
      setError(t("admin.applicationsActionError"));
      return;
    }
    setDetail(res.data);
    await reload();
  }

  if (detail) {
    const data =
      detail.candidateData && typeof detail.candidateData === "object"
        ? (detail.candidateData as Record<string, string>)
        : {};
    return (
      <div className="admin-panel">
        <button type="button" onClick={() => setDetail(null)}>
          {t("admin.applicationsBack")}
        </button>
        <h2>{data.fullName || detail.id}</h2>
        <p className="muted">{applicationStatusLabel(detail.status)}</p>
        <dl>
          <dt>{t("application.professionalCategory")}</dt>
          <dd>{data.professionalCategory ?? "—"}</dd>
          <dt>{t("application.organization")}</dt>
          <dd>{data.organization ?? "—"}</dd>
          <dt>{t("application.about")}</dt>
          <dd>{data.about ?? "—"}</dd>
          <dt>{t("application.contact")}</dt>
          <dd>{data.contact ?? "—"}</dd>
        </dl>
        <h3>{t("admin.applicationsMessages")}</h3>
        {detail.messages.length === 0 ? (
          <p className="muted">{t("application.messagesEmpty")}</p>
        ) : (
          <ul>
            {detail.messages.map((m) => (
              <li key={m.id}>{m.body}</li>
            ))}
          </ul>
        )}
        {(detail.status === "submitted" || detail.status === "needs_info") && (
          <div className="admin-actions">
            <label>
              {t("admin.applicationsMessage")}
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
              />
            </label>
            <button
              type="button"
              disabled={busy || !message.trim()}
              onClick={() => void runAction("needs_info")}
            >
              {t("admin.applicationsNeedsInfo")}
            </button>
            <label>
              {t("admin.applicationsReason")}
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
              />
            </label>
            <button
              type="button"
              disabled={busy || !reason.trim()}
              onClick={() => void runAction("approve")}
            >
              {t("admin.applicationsApprove")}
            </button>
            <button
              type="button"
              disabled={busy || !reason.trim()}
              onClick={() => void runAction("reject")}
            >
              {t("admin.applicationsReject")}
            </button>
          </div>
        )}
        {error ? <p className="invite-error">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="admin-panel">
      <h2>{t("admin.applicationsTitle")}</h2>
      <div className="admin-filters">
        {(
          [
            ["", "admin.applicationsFilterAll"],
            ["submitted", "admin.applicationsFilterSubmitted"],
            ["needs_info", "admin.applicationsFilterNeedsInfo"],
            ["approved", "admin.applicationsFilterApproved"],
            ["rejected", "admin.applicationsFilterRejected"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value || "all"}
            type="button"
            aria-pressed={filter === value}
            onClick={() => {
              setFilter(value);
              void reload(value);
            }}
          >
            {t(label)}
          </button>
        ))}
      </div>
      {error ? <p className="invite-error">{error}</p> : null}
      {items.length === 0 ? (
        <p className="muted">{t("admin.applicationsEmpty")}</p>
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th>{t("application.fullName")}</th>
              <th>{t("admin.invitesStatus")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.fullName || "—"}</td>
                <td>{applicationStatusLabel(item.status)}</td>
                <td>
                  <button type="button" onClick={() => void openDetail(item.id)}>
                    {t("admin.applicationsOpen")}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {nextCursor ? (
        <button type="button" disabled={busy} onClick={() => void loadMore()}>
          {t("admin.applicationsLoadMore")}
        </button>
      ) : null}
    </div>
  );
}
