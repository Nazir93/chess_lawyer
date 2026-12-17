import { Fragment, useEffect, useState, type FormEvent } from "react";
import { formatDateTime, t } from "@lcc/i18n";
import { SelectMenu } from "@lcc/ui";
import type {
  InviteListItem,
  InviteRedemptionItem,
  IssueInviteResponse,
} from "@lcc/contracts";
import { getCatalogMember } from "../members/api.js";
import { issueInvite, listInvites, listRedemptions, revokeInvite } from "./api.js";
import {
  clearStoredInviteLink,
  readStoredInviteLinks,
  writeStoredInviteLink,
  type StoredInviteLinks,
} from "./invite-links-storage.js";

type StatusFilter = "" | InviteListItem["status"];
type KindFilter = "" | "named" | "group";

type StoredLinks = StoredInviteLinks;

export function InvitesPage() {
  const [items, setItems] = useState<InviteListItem[]>([]);
  const [issued, setIssued] = useState<IssueInviteResponse | null>(null);
  const [kind, setKind] = useState<"named" | "group">("named");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("");
  const [kindFilter, setKindFilter] = useState<KindFilter>("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [storedLinks, setStoredLinks] = useState<Record<string, StoredLinks>>(() =>
    readStoredInviteLinks(),
  );
  const [redemptions, setRedemptions] = useState<
    Record<string, Array<InviteRedemptionItem & { label: string }>>
  >({});
  const [loadingRedeem, setLoadingRedeem] = useState<string | null>(null);

  async function refresh() {
    const res = await listInvites({
      status: statusFilter || undefined,
      kind: kindFilter || undefined,
    });
    if (!res.ok) {
      setError(t("admin.invitesLoadError"));
      return;
    }
    setItems(res.data.items);
  }

  useEffect(() => {
    void refresh();
  }, [statusFilter, kindFilter]);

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
      const links = {
        code: res.data.code,
        appLink: res.data.appLink,
        telegramLink: res.data.telegramLink,
      };
      setIssued(res.data);
      writeStoredInviteLink(res.data.id, links);
      setStoredLinks(readStoredInviteLinks());
      formEl.reset();
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function onRevoke(id: string) {
    if (!window.confirm(t("admin.invitesRevokeConfirm"))) return;
    setError(null);
    const res = await revokeInvite(id);
    if (!res.ok) {
      setError(t("admin.invitesRevokeError"));
      return;
    }
    clearStoredInviteLink(id);
    setStoredLinks(readStoredInviteLinks());
    if (openId === id) setOpenId(null);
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

  async function toggleRedemptions(id: string) {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    if (redemptions[id]) return;
    setLoadingRedeem(id);
    const res = await listRedemptions(id);
    setLoadingRedeem(null);
    if (!res.ok) {
      setError(t("admin.invitesLoadError"));
      return;
    }
    const enriched = await Promise.all(
      res.data.items.map(async (row) => {
        const cat = await getCatalogMember(row.userId);
        const label =
          cat.ok && cat.data.displayName
            ? cat.data.displayName
            : row.userId.slice(0, 8);
        return { ...row, label };
      }),
    );
    setRedemptions((prev) => ({ ...prev, [id]: enriched }));
  }

  return (
    <div className="invites-page admin-panel">
      <section className="invites-panel">
        <h3>{t("admin.invitesCreate")}</h3>
        <form className="admin-form-grid" onSubmit={onIssue}>
          <label>
            {t("admin.invitesKind")}
            <SelectMenu
              value={kind}
              onValueChange={(v) => setKind(v === "group" ? "group" : "named")}
              options={[
                { value: "named", label: t("admin.invitesKindNamed") },
                { value: "group", label: t("admin.invitesKindGroup") },
              ]}
            />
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
          <p className="muted">{t("admin.invitesCodeOnceHint")}</p>
          <IssuedLinks
            code={issued.code}
            appLink={issued.appLink}
            telegramLink={issued.telegramLink}
            copied={copied}
            onCopy={copyText}
          />
        </section>
      ) : null}

      {error ? <p className="error">{error}</p> : null}

      <section className="invites-panel">
        <h3>{t("admin.invitesListTitle")}</h3>
        <div className="admin-filter-bar">
          <label className="admin-field">
            {t("admin.invitesStatus")}
            <SelectMenu
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as StatusFilter)}
              options={[
                { value: "", label: t("admin.invitesFilterAll") },
                { value: "active", label: t("admin.invitesStatusActive") },
                { value: "exhausted", label: t("admin.invitesStatusExhausted") },
                { value: "expired", label: t("admin.invitesStatusExpired") },
                { value: "revoked", label: t("admin.invitesStatusRevoked") },
              ]}
            />
          </label>
          <label className="admin-field">
            {t("admin.invitesKind")}
            <SelectMenu
              value={kindFilter}
              onValueChange={(v) => setKindFilter(v as KindFilter)}
              options={[
                { value: "", label: t("admin.invitesFilterAll") },
                { value: "named", label: t("admin.invitesKindNamed") },
                { value: "group", label: t("admin.invitesKindGroup") },
              ]}
            />
          </label>
        </div>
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
                <th>{t("admin.invitesLinksCol")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <Fragment key={row.id}>
                  <tr>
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
                      {storedLinks[row.id] ? (
                        <div className="row-actions">
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(
                                `${row.id}-app`,
                                storedLinks[row.id]!.appLink,
                              )
                            }
                          >
                            {copied === `${row.id}-app`
                              ? t("admin.invitesCopied")
                              : t("admin.invitesCopyLink")}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(`${row.id}-code`, storedLinks[row.id]!.code)
                            }
                          >
                            {copied === `${row.id}-code`
                              ? t("admin.invitesCopied")
                              : t("admin.invitesCopyCode")}
                          </button>
                        </div>
                      ) : (
                        <span className="muted">{t("admin.invitesNoStoredLink")}</span>
                      )}
                    </td>
                    <td className="row-actions">
                      <button
                        type="button"
                        onClick={() => void toggleRedemptions(row.id)}
                      >
                        {openId === row.id
                          ? t("admin.invitesHideRedeemed")
                          : t("admin.invitesShowRedeemed")}
                      </button>
                      {row.status === "active" ? (
                        <button
                          type="button"
                          className="invites-revoke"
                          onClick={() => void onRevoke(row.id)}
                        >
                          {t("admin.invitesRevoke")}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                  {openId === row.id ? (
                    <tr>
                      <td colSpan={6}>
                        {loadingRedeem === row.id ? (
                          <p className="muted">{t("a11y.loading")}</p>
                        ) : (redemptions[row.id] ?? []).length === 0 ? (
                          <p className="muted">{t("admin.invitesRedeemedEmpty")}</p>
                        ) : (
                          <ul className="admin-list">
                            {(redemptions[row.id] ?? []).map((r) => (
                              <li key={r.id}>
                                {r.label} · {formatDateTime(r.redeemedAt)}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function IssuedLinks({
  code,
  appLink,
  telegramLink,
  copied,
  onCopy,
}: {
  code: string;
  appLink: string;
  telegramLink: string | null;
  copied: string | null;
  onCopy: (label: string, value: string) => void;
}) {
  return (
    <>
      <p>
        <strong>{t("admin.invitesCode")}:</strong>{" "}
        <code className="mono break">{code}</code>{" "}
        <button type="button" onClick={() => void onCopy("code", code)}>
          {copied === "code" ? t("admin.invitesCopied") : t("admin.invitesCopy")}
        </button>
      </p>
      <p>
        <strong>{t("admin.invitesAppLink")}:</strong>{" "}
        <code className="mono break">{appLink}</code>{" "}
        <button type="button" onClick={() => void onCopy("app", appLink)}>
          {copied === "app" ? t("admin.invitesCopied") : t("admin.invitesCopy")}
        </button>
      </p>
      {telegramLink ? (
        <p>
          <strong>{t("admin.invitesTelegramLink")}:</strong>{" "}
          <code className="mono break">{telegramLink}</code>{" "}
          <button type="button" onClick={() => void onCopy("tg", telegramLink)}>
            {copied === "tg" ? t("admin.invitesCopied") : t("admin.invitesCopy")}
          </button>
        </p>
      ) : null}
    </>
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
