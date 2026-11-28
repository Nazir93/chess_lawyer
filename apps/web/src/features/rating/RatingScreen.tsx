import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import type { RatingLeaderboardRow } from "@lcc/contracts";
import { Button, EmptyState, RatingRow } from "@lcc/ui";
import { CatalogScreen } from "../catalog/CatalogScreen.js";
import { formatRatingDelta, ratingDeltaTone } from "./format.js";
import { fileUrl, listRatings } from "./api.js";

export function RatingScreen({
  onHome,
  onEvents,
  onProfile,
}: {
  onHome: () => void;
  onEvents: () => void;
  onProfile: () => void;
}) {
  const [items, setItems] = useState<RatingLeaderboardRow[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [catalogUserId, setCatalogUserId] = useState<string | null>(null);

  async function load(cursor?: string | null, append = false) {
    setLoading(true);
    setError(null);
    const res = await listRatings({ cursor: cursor ?? null });
    setLoading(false);
    if (!res.ok) {
      setError(res.network ? t("states.offlineBody") : t("clubRating.loadError"));
      return;
    }
    setItems((prev) => (append ? [...prev, ...res.data.items] : res.data.items));
    setNextCursor(res.data.nextCursor);
  }

  useEffect(() => {
    void load(null, false);
  }, []);

  if (catalogUserId) {
    return (
      <CatalogScreen
        onBack={() => setCatalogUserId(null)}
        initialUserId={catalogUserId}
      />
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">{t("brand.name")}</p>
          <h1>{t("clubRating.title")}</h1>
          <p className="muted">{t("clubRating.disclaimer")}</p>
        </div>
      </header>

      {error ? <EmptyState title={t("states.errorTitle")} body={error} /> : null}
      {loading && items.length === 0 ? <p>{t("auth.splashLoading")}</p> : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyState
          title={t("clubRating.emptyTitle")}
          body={t("clubRating.emptyBody")}
        />
      ) : (
        <ul className="event-list">
          {items.map((row) => {
            const meta = t("clubRating.meta", {
              tournaments: row.tournamentsCount,
              games: row.ratedGamesCount,
            });
            const provisional = row.provisional
              ? ` · ${t("clubRating.provisional")}`
              : "";
            const content = (
              <RatingRow
                rank={row.rank}
                name={row.displayName}
                rating={row.rating}
                deltaLabel={formatRatingDelta(row.delta)}
                deltaTone={ratingDeltaTone(row.delta)}
                avatarSrc={fileUrl(row.avatarUrl) ?? undefined}
                meta={`${meta}${provisional}`}
              />
            );
            return (
              <li key={row.membershipId}>
                {row.catalogVisible ? (
                  <button type="button" onClick={() => setCatalogUserId(row.userId)}>
                    {content}
                  </button>
                ) : (
                  <div>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {nextCursor ? (
        <Button
          type="button"
          disabled={loading}
          onClick={() => void load(nextCursor, true)}
        >
          {t("clubRating.loadMore")}
        </Button>
      ) : null}

      <nav className="bottom-nav" aria-label={t("a11y.mainNav")}>
        <button type="button" onClick={onHome}>
          {t("nav.home")}
        </button>
        <button type="button" onClick={onEvents}>
          {t("nav.events")}
        </button>
        <button type="button" aria-current="page">
          {t("nav.rating")}
        </button>
        <button type="button" onClick={onProfile}>
          {t("nav.profile")}
        </button>
      </nav>
    </div>
  );
}
