import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import type { MemberDetail, MemberListItem } from "@lcc/contracts";
import { exportMembers } from "../audit/api.js";
import {
  getMember,
  listMembers,
  restoreMember,
  suspendMember,
  terminateMember,
} from "./api.js";

type View = { kind: "list" } | { kind: "detail"; id: string };

export function MembersPage({ superadmin = false }: { superadmin?: boolean }) {
  const [view, setView] = useState<View>({ kind: "list" });
  const [items, setItems] = useState<MemberListItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [detail, setDetail] = useState<MemberDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (view.kind !== "list") return;
    void (async () => {
      setLoading(true);
      setError(null);
      const res = await listMembers();
      setLoading(false);
      if (!res.ok) {
        setError(t("admin.membersLoadError"));
        return;
      }
      setItems(res.data.items);
      setCursor(res.data.nextCursor);
    })();
  }, [view.kind]);

  useEffect(() => {
    if (view.kind !== "detail") return;
    void (async () => {
      setLoading(true);
      setError(null);
      setReason("");
      setToast(null);
      const res = await getMember(view.id);
      setLoading(false);
      if (!res.ok) {
        setError(t("admin.membersLoadError"));
        return;
      }
      setDetail(res.data);
    })();
  }, [view]);

  async function loadMore() {
    if (!cursor) return;
    const res = await listMembers(cursor);
    if (!res.ok) {
      setError(t("admin.membersLoadError"));
      return;
    }
    setItems((prev) => [...prev, ...res.data.items]);
    setCursor(res.data.nextCursor);
  }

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
    setToast(t("admin.membersActionOk"));
    setReason("");
  }

  if (view.kind === "detail") {
    return (
      <div className="admin-panel">
        <button type="button" onClick={() => setView({ kind: "list" })}>
          {t("admin.membersBack")}
        </button>
        {error ? <p className="error">{error}</p> : null}
        {toast ? <p className="muted">{toast}</p> : null}
        {loading || !detail ? (
          <p className="muted">{t("a11y.loading")}</p>
        ) : (
          <article>
            <h2>{detail.displayName ?? detail.number}</h2>
            <p>
              {t("admin.membersNumber")}: {detail.number}
            </p>
            <p>
              {t("admin.membersStatus")}: {detail.status}
              {detail.honorary ? ` · ${t("admin.membersHonorary")}` : ""}
            </p>
            <p>
              {t("admin.membersStart")}: {detail.startDate}
            </p>
            {detail.endDate ? <p>end: {detail.endDate}</p> : null}

            <label>
              {t("admin.membersReason")}
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                maxLength={1000}
              />
            </label>
            <p>
              {detail.status === "active" ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction("suspend")}
                  >
                    {t("admin.membersSuspend")}
                  </button>{" "}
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
                  </button>{" "}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction("terminate")}
                  >
                    {t("admin.membersTerminate")}
                  </button>
                </>
              ) : null}
            </p>
          </article>
        )}
      </div>
    );
  }

  return (
    <div className="admin-panel">
      <h2>{t("admin.membersTitle")}</h2>
      {superadmin ? (
        <p>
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
        </p>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
      {loading && items.length === 0 ? (
        <p className="muted">{t("a11y.loading")}</p>
      ) : items.length === 0 ? (
        <p className="muted">{t("admin.membersEmpty")}</p>
      ) : (
        <ul className="admin-list">
          {items.map((m) => (
            <li key={m.id}>
              <div>
                <strong>{m.displayName ?? m.number}</strong>
                <p className="muted">
                  {m.number} · {m.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setView({ kind: "detail", id: m.id })}
              >
                {t("admin.membersOpen")}
              </button>
            </li>
          ))}
        </ul>
      )}
      {cursor ? (
        <button type="button" onClick={() => void loadMore()}>
          {t("admin.membersLoadMore")}
        </button>
      ) : null}
    </div>
  );
}
