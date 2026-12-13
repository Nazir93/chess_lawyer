import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import type { IssueInviteResponse, LeadDetail, LeadListItem } from "@lcc/contracts";
import { writeStoredInviteLink } from "../invites/invite-links-storage.js";
import { getLead, inviteLead, listLeads, patchLead } from "./api.js";

type Filter = "" | "new" | "contacted" | "invited" | "declined" | "spam";

function leadStatusLabel(status: string): string {
  switch (status) {
    case "new":
      return t("admin.leadsFilterNew");
    case "contacted":
      return t("admin.leadsFilterContacted");
    case "invited":
      return t("admin.leadsFilterInvited");
    case "declined":
      return t("admin.leadsFilterDeclined");
    case "spam":
      return t("admin.leadsFilterSpam");
    default:
      return status;
  }
}

export function LeadsPage() {
  const [filter, setFilter] = useState<Filter>("");
  const [items, setItems] = useState<LeadListItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [detail, setDetail] = useState<LeadDetail | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [issuedInvite, setIssuedInvite] = useState<IssueInviteResponse | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function load(reset = true) {
    setLoading(true);
    setError(null);
    const res = await listLeads(
      filter || undefined,
      reset ? undefined : (cursor ?? undefined),
    );
    setLoading(false);
    if (!res.ok) {
      setError(t("admin.leadsLoadError"));
      return;
    }
    setItems((prev) => (reset ? res.data.items : [...prev, ...res.data.items]));
    setCursor(res.data.nextCursor);
  }

  useEffect(() => {
    void load(true);
  }, [filter]);

  async function open(id: string) {
    setIssuedInvite(null);
    const res = await getLead(id);
    if (!res.ok) {
      setError(t("admin.leadsLoadError"));
      return;
    }
    setDetail(res.data);
    setNote(res.data.adminNote ?? "");
  }

  async function saveStatus(status?: string) {
    if (!detail) return;
    const res = await patchLead(detail.id, {
      status,
      adminNote: note,
    });
    if (!res.ok) {
      setError(t("admin.leadsActionError"));
      return;
    }
    setDetail(res.data);
    void load(true);
  }

  async function issueInvite() {
    if (!detail) return;
    const res = await inviteLead(detail.id);
    if (!res.ok) {
      setError(t("admin.leadsActionError"));
      return;
    }
    setDetail(res.data.lead);
    setIssuedInvite(res.data.invite);
    writeStoredInviteLink(res.data.invite.id, {
      code: res.data.invite.code,
      appLink: res.data.invite.appLink,
      telegramLink: res.data.invite.telegramLink,
    });
    void load(true);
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

  if (detail) {
    return (
      <div className="admin-panel">
        <button type="button" onClick={() => setDetail(null)}>
          {t("admin.leadsBack")}
        </button>
        <h2>{detail.name}</h2>
        <p>
          {detail.contactKind}: {detail.contactValue}
        </p>
        <p>
          {t("admin.leadsStatus")}: {leadStatusLabel(detail.status)}
        </p>
        {detail.practiceArea ? <p>{detail.practiceArea}</p> : null}
        {detail.chessLevel ? <p>{detail.chessLevel}</p> : null}
        {detail.comment ? <p>{detail.comment}</p> : null}
        <label>
          {t("admin.leadsNote")}
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
        </label>
        <div className="row">
          <button type="button" onClick={() => void saveStatus()}>
            {t("admin.leadsSave")}
          </button>
          {detail.status === "new" ? (
            <button type="button" onClick={() => void saveStatus("contacted")}>
              {t("admin.leadsMarkContacted")}
            </button>
          ) : null}
          {detail.status === "new" || detail.status === "contacted" ? (
            <>
              <button type="button" onClick={() => void issueInvite()}>
                {t("admin.leadsInvite")}
              </button>
              <button type="button" onClick={() => void saveStatus("declined")}>
                {t("admin.leadsMarkDeclined")}
              </button>
              <button type="button" onClick={() => void saveStatus("spam")}>
                {t("admin.leadsMarkSpam")}
              </button>
            </>
          ) : null}
        </div>
        {issuedInvite ? (
          <section className="invites-panel issued">
            <h3>{t("admin.leadsInviteIssued")}</h3>
            <p className="muted">{t("admin.invitesCodeOnceHint")}</p>
            <p>
              <strong>{t("admin.invitesCode")}:</strong>{" "}
              <code className="mono break">{issuedInvite.code}</code>{" "}
              <button
                type="button"
                onClick={() => void copyText("code", issuedInvite.code)}
              >
                {copied === "code" ? t("admin.invitesCopied") : t("admin.invitesCopy")}
              </button>
            </p>
            <p>
              <strong>{t("admin.invitesAppLink")}:</strong>{" "}
              <code className="mono break">{issuedInvite.appLink}</code>{" "}
              <button
                type="button"
                onClick={() => void copyText("app", issuedInvite.appLink)}
              >
                {copied === "app" ? t("admin.invitesCopied") : t("admin.invitesCopy")}
              </button>
            </p>
            {issuedInvite.telegramLink ? (
              <p>
                <strong>{t("admin.invitesTelegramLink")}:</strong>{" "}
                <code className="mono break">{issuedInvite.telegramLink}</code>{" "}
                <button
                  type="button"
                  onClick={() => void copyText("tg", issuedInvite.telegramLink ?? "")}
                >
                  {copied === "tg" ? t("admin.invitesCopied") : t("admin.invitesCopy")}
                </button>
              </p>
            ) : null}
          </section>
        ) : null}
        {error ? <p className="error">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="admin-panel">
      <h2>{t("admin.leadsTitle")}</h2>
      <div className="admin-filters">
        {(
          [
            ["", "admin.leadsFilterAll"],
            ["new", "admin.leadsFilterNew"],
            ["contacted", "admin.leadsFilterContacted"],
            ["invited", "admin.leadsFilterInvited"],
            ["declined", "admin.leadsFilterDeclined"],
            ["spam", "admin.leadsFilterSpam"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value || "all"}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {t(label)}
          </button>
        ))}
      </div>
      {loading ? <p className="muted">{t("a11y.loading")}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {items.length === 0 && !loading ? (
        <p className="muted">{t("admin.leadsEmpty")}</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => void open(item.id)}>
                {item.name} · {leadStatusLabel(item.status)} · {item.contactValue}
              </button>
            </li>
          ))}
        </ul>
      )}
      {cursor ? (
        <button type="button" onClick={() => void load(false)}>
          {t("admin.leadsLoadMore")}
        </button>
      ) : null}
    </div>
  );
}
