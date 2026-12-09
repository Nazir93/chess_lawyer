import { useEffect, useState, type FormEvent } from "react";
import { formatDateTime, t } from "@lcc/i18n";
import type { InviteListItem, IssueInviteResponse } from "@lcc/contracts";
import { issueInvite, listInvites, revokeInvite } from "./api.js";

export function InvitesPage() {
  const [items, setItems] = useState<InviteListItem[]>([]);
  const [issued, setIssued] = useState<IssueInviteResponse | null>(null);
  const [kind, setKind] = useState<"named" | "group">("named");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  async function refresh() {
    const res = await listInvites();
    if (!res.ok) {
      setError(t("admin.invitesLoadError"));
      return;
    }
    setItems(res.data.items);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function onIssue(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const intendedFor = String(form.get("intendedFor") ?? "").trim();
    const maxUsesRaw = String(form.get("maxUses") ?? "").trim();
    const maxUses = kind === "group" && maxUsesRaw ? Number(maxUsesRaw) : undefined;
    try {
      const res = await issueInvite({
        kind,
        intendedFor: intendedFor || null,
        maxUses,
      });
      if (!res.ok) {
        setError(t("admin.invitesIssueError"));
        return;
      }
      setIssued(res.data);
      formEl.reset();
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function onRevoke(id: string) {
    setError(null);
    const res = await revokeInvite(id);
    if (!res.ok) {
      setError(t("admin.invitesRevokeError"));
      return;
    }
    await refresh();
  }

  async function copyText(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="invites-page admin-panel">
      <h2>{t("admin.invitesTitle")}</h2>

      <section className="invites-panel">
        <h3>{t("admin.invitesCreate")}</h3>
        <form className="admin-form" onSubmit={onIssue}>
          <label>
            {t("admin.invitesKind")}
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value === "group" ? "group" : "named")}
            >
              <option value="named">{t("admin.invitesKindNamed")}</option>
              <option value="group">{t("admin.invitesKindGroup")}</option>
            </select>
          </label>
          <label>
            {t("admin.invitesIntendedFor")}
            <input name="intendedFor" maxLength={200} />
            <span className="muted">{t("admin.invitesIntendedForHint")}</span>
          </label>
          {kind === "group" ? (
            <label>
              {t("admin.invitesMaxUses")}
              <input name="maxUses" type="number" min={1} max={20} defaultValue={20} />
            </label>
          ) : null}
          <button type="submit" disabled={busy}>
            {t("admin.invitesIssue")}
          </button>
        </form>
      </section>

      {issued ? (
        <section className="invites-panel issued">
          <h3>{t("admin.invitesIssuedTitle")}</h3>
          <p>
            <strong>{t("admin.invitesCode")}:</strong>{" "}
            <code className="mono break">{issued.code}</code>{" "}
            <button type="button" onClick={() => void copyText("code", issued.code)}>
              {copied === "code" ? t("admin.invitesCopied") : t("admin.invitesCopy")}
            </button>
          </p>
          <p>
            <strong>{t("admin.invitesAppLink")}:</strong>{" "}
            <code className="mono break">{issued.appLink}</code>{" "}
            <button type="button" onClick={() => void copyText("app", issued.appLink)}>
              {copied === "app" ? t("admin.invitesCopied") : t("admin.invitesCopy")}
            </button>
          </p>
          {issued.telegramLink ? (
            <p>
              <strong>{t("admin.invitesTelegramLink")}:</strong>{" "}
              <code className="mono break">{issued.telegramLink}</code>{" "}
              <button
                type="button"
                onClick={() => void copyText("tg", issued.telegramLink ?? "")}
              >
                {copied === "tg" ? t("admin.invitesCopied") : t("admin.invitesCopy")}
              </button>
            </p>
          ) : null}
        </section>
      ) : null}

      {error ? <p className="error">{error}</p> : null}

      <section className="invites-panel">
        <h3>{t("admin.invitesListTitle")}</h3>
        {items.length === 0 ? (
          <p className="muted">{t("admin.invitesEmpty")}</p>
        ) : (
          <table className="invites-table">
            <thead>
              <tr>
                <th>{t("admin.invitesKind")}</th>
                <th>{t("admin.invitesIntendedFor")}</th>
                <th>{t("admin.invitesStatus")}</th>
                <th>{t("admin.invitesMaxUses")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id}>
                  <td>
                    {row.kind === "named"
                      ? t("admin.invitesKindNamed")
                      : t("admin.invitesKindGroup")}
                  </td>
                  <td>{row.intendedFor ?? "—"}</td>
                  <td>
                    {statusLabel(row.status)}
                    <div className="muted">{formatDateTime(row.expiresAt)}</div>
                  </td>
                  <td>
                    {t("admin.invitesUses", {
                      used: row.usedCount,
                      max: row.maxUses,
                    })}
                  </td>
                  <td>
                    {row.status === "active" ? (
                      <button type="button" onClick={() => void onRevoke(row.id)}>
                        {t("admin.invitesRevoke")}
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function statusLabel(status: InviteListItem["status"]): string {
  switch (status) {
    case "active":
      return t("admin.invitesStatusActive");
    case "exhausted":
      return t("admin.invitesStatusExhausted");
    case "expired":
      return t("admin.invitesStatusExpired");
    case "revoked":
      return t("admin.invitesStatusRevoked");
    default:
      return status;
  }
}
