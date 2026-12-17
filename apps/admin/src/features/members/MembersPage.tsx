import { useEffect, useMemo, useState } from "react";
import { formatDateTime, t } from "@lcc/i18n";
import type { CatalogMemberDetail, MemberDetail, MemberListItem } from "@lcc/contracts";
import { exportMembers } from "../audit/api.js";
import {
  getCatalogMember,
  getMember,
  listMembers,
  patchMemberNote,
  restoreMember,
  suspendMember,
  terminateMember,
} from "./api.js";

type View = { kind: "list" } | { kind: "detail"; id: string };
type StatusFilter = "" | "active" | "suspended" | "terminated";

function membershipStatusLabel(status: string): string {
  switch (status) {
    case "active":
      return t("status.membership.active");
    case "suspended":
      return t("status.membership.suspended");
    case "terminated":
      return t("status.membership.terminated");
    default:
      return status;
  }
}

function matchesQuery(m: MemberListItem, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return (
    m.number.toLowerCase().includes(needle) ||
    (m.displayName?.toLowerCase().includes(needle) ?? false)
  );
}

export function MembersPage({
  superadmin = false,
  focusMemberId,
  onMemberFocus,
  onMemberList,
}: {
  superadmin?: boolean;
  /** Membership id from `#/members/:id`. */
  focusMemberId?: string;
  onMemberFocus?: (membershipId: string) => void;
  onMemberList?: () => void;
}) {
  const [view, setView] = useState<View>(() =>
    focusMemberId ? { kind: "detail", id: focusMemberId } : { kind: "list" },
  );
  const [items, setItems] = useState<MemberListItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [detail, setDetail] = useState<MemberDetail | null>(null);
  const [catalog, setCatalog] = useState<CatalogMemberDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [reason, setReason] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (focusMemberId) {
      setView({ kind: "detail", id: focusMemberId });
      return;
    }
    setView({ kind: "list" });
  }, [focusMemberId]);

  async function loadList(reset: boolean) {
    setLoading(true);
    setError(null);
    const res = await listMembers({
      status: statusFilter,
      cursor: reset ? null : cursor,
    });
    setLoading(false);
    if (!res.ok) {
      setError(t("admin.membersLoadError"));
      return;
    }
    setItems((prev) => (reset ? res.data.items : [...prev, ...res.data.items]));
    setCursor(res.data.nextCursor);
  }

  useEffect(() => {
    if (view.kind !== "list") return;
    setCursor(null);
    void loadList(true);
  }, [view.kind, statusFilter]);

  const detailId = view.kind === "detail" ? view.id : null;

  useEffect(() => {
    if (!detailId) return;
    let cancelled = false;
    setDetail(null);
    void (async () => {
      setLoading(true);
      setError(null);
      setReason("");
      setAdminNote("");
      setToast(null);
      setCatalog(null);
      const res = await getMember(detailId);
      if (cancelled) return;
      if (!res.ok) {
        setLoading(false);
        setError(t("admin.membersLoadError"));
        return;
      }
      setDetail(res.data);
      setAdminNote(res.data.adminNote ?? "");
      const cat = await getCatalogMember(res.data.userId);
      if (cancelled) return;
      if (cat.ok) setCatalog(cat.data);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [detailId]);

  const visible = useMemo(
    () => items.filter((m) => matchesQuery(m, query)),
    [items, query],
  );

  async function runAction(action: "suspend" | "terminate" | "restore") {
    if (!detail) return;
    if (reason.trim().length < 3) {
      setError(t("admin.membersReason"));
      return;
    }
    setBusy(true);
    setError(null);
    const fn =
      action === "suspend"
        ? suspendMember
        : action === "terminate"
          ? terminateMember
          : restoreMember;
    const res = await fn(detail.id, reason.trim());
    setBusy(false);
    if (!res.ok) {
      setError(t("admin.membersActionError"));
      return;
    }
    setDetail(res.data);
    setAdminNote(res.data.adminNote ?? "");
    setToast(t("admin.membersActionOk"));
    setReason("");
  }

  async function saveNote() {
    if (!detail) return;
    setBusy(true);
    setError(null);
    const note = adminNote.trim() === "" ? null : adminNote.trim();
    const res = await patchMemberNote(detail.id, note);
    setBusy(false);
    if (!res.ok) {
      setError(t("admin.membersActionError"));
      return;
    }
    setDetail(res.data);
    setAdminNote(res.data.adminNote ?? "");
    setToast(t("admin.membersNoteSaved"));
  }

  function openDetail(membershipId: string) {
    setView({ kind: "detail", id: membershipId });
    onMemberFocus?.(membershipId);
  }

  function backToList() {
    setView({ kind: "list" });
    onMemberList?.();
  }

  if (view.kind === "detail") {
    return (
      <div className="admin-panel">
        <button type="button" onClick={backToList}>
          {t("admin.membersBack")}
        </button>
        {error ? <p className="error">{error}</p> : null}
        {toast ? <p className="muted">{toast}</p> : null}
        {loading || !detail ? (
          <p className="muted">{t("a11y.loading")}</p>
        ) : (
          <article className="stack members-dossier">
            <h2>{detail.displayName ?? catalog?.displayName ?? detail.number}</h2>
            <dl className="members-dossier-grid">
              <div>
                <dt>{t("admin.membersNumber")}</dt>
                <dd>{detail.number}</dd>
              </div>
              <div>
                <dt>{t("admin.membersStatus")}</dt>
                <dd>
                  {membershipStatusLabel(detail.status)}
                  {detail.honorary ? ` · ${t("admin.membersHonorary")}` : ""}
                </dd>
              </div>
              <div>
                <dt>{t("admin.membersStart")}</dt>
                <dd>
                  {formatDateTime(`${detail.startDate}T12:00:00.000Z`, {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </dd>
              </div>
              {detail.endDate ? (
                <div>
                  <dt>{t("admin.membersEnd")}</dt>
                  <dd>
                    {formatDateTime(`${detail.endDate}T12:00:00.000Z`, {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </dd>
                </div>
              ) : null}
              {catalog?.profession ? (
                <div>
                  <dt>{t("admin.membersProfession")}</dt>
                  <dd>{catalog.profession}</dd>
                </div>
              ) : null}
              {catalog?.specialization ? (
                <div>
                  <dt>{t("admin.membersSpecialization")}</dt>
                  <dd>{catalog.specialization}</dd>
                </div>
              ) : null}
              {catalog?.telegramUsername ? (
                <div>
                  <dt>{t("admin.membersTelegram")}</dt>
                  <dd>
                    <a
                      href={`https://t.me/${catalog.telegramUsername.replace(/^@/, "")}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      @{catalog.telegramUsername.replace(/^@/, "")}
                    </a>
                  </dd>
                </div>
              ) : null}
              {catalog ? (
                <div>
                  <dt>{t("admin.membersRating")}</dt>
                  <dd>
                    {catalog.rating.rating}
                    {catalog.rating.provisional
                      ? ` (${t("admin.membersRatingProvisional")})`
                      : ""}
                  </dd>
                </div>
              ) : null}
            </dl>
            {catalog?.about ? <p className="muted">{catalog.about}</p> : null}

            <label className="admin-field">
              {t("admin.membersNote")}
              <textarea
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                rows={3}
                maxLength={2000}
              />
            </label>
            <p className="muted">{t("admin.membersNoteHint")}</p>
            <button type="button" disabled={busy} onClick={() => void saveNote()}>
              {t("admin.membersNoteSave")}
            </button>

            <label className="admin-field">
              {t("admin.membersReason")}
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                maxLength={1000}
              />
            </label>
            <div className="admin-filters row-actions">
              {detail.status === "active" ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction("suspend")}
                  >
                    {t("admin.membersSuspend")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction("terminate")}
                  >
                    {t("admin.membersTerminate")}
                  </button>
                </>
              ) : null}
              {detail.status === "suspended" ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction("restore")}
                  >
                    {t("admin.membersRestore")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction("terminate")}
                  >
                    {t("admin.membersTerminate")}
                  </button>
                </>
              ) : null}
            </div>
            <p className="muted">{t("admin.membersDossierHint")}</p>
          </article>
        )}
      </div>
    );
  }

  return (
    <div className="admin-panel">
      <h2>{t("admin.membersTitle")}</h2>
      <div className="admin-filter-bar members-filters">
        <label className="admin-field">
          {t("admin.membersSearch")}
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("admin.membersSearchHint")}
          />
        </label>
        <label className="admin-field">
          {t("admin.membersFilterStatus")}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          >
            <option value="">{t("admin.membersFilterAll")}</option>
            <option value="active">{t("status.membership.active")}</option>
            <option value="suspended">{t("status.membership.suspended")}</option>
            <option value="terminated">{t("status.membership.terminated")}</option>
          </select>
        </label>
        {superadmin ? (
          <button
            type="button"
            onClick={() => {
              void exportMembers().then((res) => {
                if (!res.ok) setError(t("admin.membersExportError"));
              });
            }}
          >
            {t("admin.membersExport")}
          </button>
        ) : null}
      </div>
      {error ? <p className="error">{error}</p> : null}
      {loading && items.length === 0 ? (
        <p className="muted">{t("a11y.loading")}</p>
      ) : visible.length === 0 ? (
        <p className="muted">{t("admin.membersEmpty")}</p>
      ) : (
        <ul className="admin-list">
          {visible.map((m) => (
            <li key={m.id}>
              <div>
                <strong>{m.displayName ?? m.number}</strong>
                <p className="muted">
                  {m.number} · {membershipStatusLabel(m.status)}
                </p>
              </div>
              <button type="button" onClick={() => openDetail(m.id)}>
                {t("admin.membersOpen")}
              </button>
            </li>
          ))}
        </ul>
      )}
      {cursor ? (
        <button type="button" onClick={() => void loadList(false)}>
          {t("admin.membersLoadMore")}
        </button>
      ) : null}
    </div>
  );
}
