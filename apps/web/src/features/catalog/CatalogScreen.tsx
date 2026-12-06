import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import type { CatalogMemberDetail, CatalogMemberListItem } from "@lcc/contracts";
import { AppHeader, Avatar, Button, EmptyState, TextField } from "@lcc/ui";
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
    const avatar = fileUrl(detail.avatarUrl) ?? undefined;
    const meta = [detail.profession, detail.specialization].filter(Boolean).join(" · ");
    return (
      <div className="app-shell">
        <AppHeader title={t("catalog.memberTitle")} onBack={() => setDetail(null)} />
        <div className="catalog-detail-block">
          <header className="profile-hero">
            <Avatar name={detail.displayName} src={avatar} size="lg" />
            <h1 className="profile-hero__name">{detail.displayName}</h1>
            {meta ? <p className="profile-hero__meta">{meta}</p> : null}
            {detail.telegramUsername ? (
              <p className="profile-hero__meta">@{detail.telegramUsername}</p>
            ) : null}
          </header>

          {detail.about ? (
            <article className="home-card">
              <p className="home-section-label">{t("profile.about")}</p>
              <p className="catalog-about">{detail.about}</p>
            </article>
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
      </div>
    );
  }

  return (
    <div className="app-shell">
      <AppHeader title={t("catalog.title")} onBack={onBack} />

      <form
        className="catalog-filters home-card"
        onSubmit={(e) => {
          e.preventDefault();
          void load(null, false);
        }}
      >
        <TextField
          label={t("catalog.search")}
          name="catalog-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <TextField
          label={t("catalog.specialization")}
          name="catalog-spec"
          value={specialization}
          onChange={(e) => setSpecialization(e.target.value)}
        />
        <Button type="submit">{t("catalog.apply")}</Button>
      </form>

      {error ? <EmptyState title={t("states.errorTitle")} body={error} /> : null}
      {loading && items.length === 0 ? (
        <p className="muted">{t("auth.splashLoading")}</p>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyState title={t("catalog.emptyTitle")} body={t("catalog.emptyBody")} />
      ) : (
        <ul className="catalog-list">
          {items.map((m) => {
            const rowMeta = [m.profession, m.specialization]
              .filter(Boolean)
              .join(" · ");
            return (
              <li key={m.userId}>
                <button
                  type="button"
                  className="catalog-list__btn"
                  onClick={() => void openMember(m.userId)}
                >
                  <Avatar
                    name={m.displayName}
                    src={fileUrl(m.avatarUrl) ?? undefined}
                  />
                  <div>
                    <strong>{m.displayName}</strong>
                    {rowMeta ? <span className="muted">{rowMeta}</span> : null}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {nextCursor ? (
        <Button
          type="button"
          variant="secondary"
          disabled={loading}
          onClick={() => void load(nextCursor, true)}
        >
          {t("catalog.loadMore")}
        </Button>
      ) : null}
    </div>
  );
}
