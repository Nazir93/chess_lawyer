import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import type { CatalogMemberDetail, CatalogMemberListItem } from "@lcc/contracts";
import { Button, EmptyState } from "@lcc/ui";
import { MemberRatingBlock } from "../rating/MemberRatingBlock.js";
import { fileUrl, getCatalogMember, listCatalogMembers } from "./api.js";

export function CatalogScreen({
  onBack,
  initialUserId,
}: {
  onBack: () => void;
  initialUserId?: string;
}) {
  const [q, setQ] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [items, setItems] = useState<CatalogMemberListItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<CatalogMemberDetail | null>(null);

  async function load(cursor?: string | null, append = false) {
    setLoading(true);
    setError(null);
    const res = await listCatalogMembers({
      q: q.trim() || undefined,
      specialization: specialization.trim() || undefined,
      cursor: cursor ?? null,
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.network ? t("states.offlineBody") : t("catalog.loadError"));
      return;
    }
    setItems((prev) => (append ? [...prev, ...res.data.items] : res.data.items));
    setNextCursor(res.data.nextCursor);
  }

  useEffect(() => {
    void load(null, false);
    // initial only
  }, []);

  useEffect(() => {
    if (!initialUserId) return;
    void openMember(initialUserId);
  }, [initialUserId]);

  async function openMember(userId: string) {
    const res = await getCatalogMember(userId);
    if (!res.ok) {
      setError(t("catalog.detailError"));
      return;
    }
    setDetail(res.data);
  }

  if (detail) {
    const avatar = fileUrl(detail.avatarUrl);
    return (
      <div className="app-shell">
        <header className="app-header">
          <div>
            <button type="button" className="icon-btn" onClick={() => setDetail(null)}>
              {t("actions.back")}
            </button>
            <h1>{detail.displayName}</h1>
          </div>
        </header>
        {avatar ? (
          <img
            src={avatar}
            alt=""
            width={96}
            height={96}
            style={{ borderRadius: "50%", objectFit: "cover" }}
          />
        ) : null}
        {detail.about ? <p>{detail.about}</p> : null}
        {detail.profession ? (
          <p className="muted">
            {detail.profession}
            {detail.specialization ? ` · ${detail.specialization}` : ""}
          </p>
        ) : null}
        {detail.telegramUsername ? (
          <p className="muted">@{detail.telegramUsername}</p>
        ) : null}
        {detail.externalRating ? (
          <p className="muted">
            {t("catalog.externalRating")}: {detail.externalRating}
            {detail.externalRatingUrl ? (
              <>
                {" · "}
                <a href={detail.externalRatingUrl} rel="noreferrer" target="_blank">
                  {t("catalog.externalLink")}
                </a>
              </>
            ) : null}
          </p>
        ) : null}
        <MemberRatingBlock
          rating={detail.rating}
          tournamentHistory={detail.tournamentHistory}
          games={detail.games}
        />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <button type="button" className="icon-btn" onClick={onBack}>
            {t("actions.back")}
          </button>
          <h1>{t("catalog.title")}</h1>
        </div>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load(null, false);
        }}
      >
        <label>
          {t("catalog.search")}
          <input value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label>
          {t("catalog.specialization")}
          <input
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
          />
        </label>
        <Button type="submit">{t("catalog.apply")}</Button>
      </form>

      {error ? <EmptyState title={t("states.errorTitle")} body={error} /> : null}
      {loading && items.length === 0 ? <p>{t("auth.splashLoading")}</p> : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyState title={t("catalog.emptyTitle")} body={t("catalog.emptyBody")} />
      ) : (
        <ul className="event-list">
          {items.map((m) => (
            <li key={m.userId}>
              <button type="button" onClick={() => void openMember(m.userId)}>
                <strong>{m.displayName}</strong>
                {m.profession || m.specialization ? (
                  <span className="muted">
                    {[m.profession, m.specialization].filter(Boolean).join(" · ")}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
      {nextCursor ? (
        <Button
          type="button"
          disabled={loading}
          onClick={() => void load(nextCursor, true)}
        >
          {t("catalog.loadMore")}
        </Button>
      ) : null}
    </div>
  );
}
