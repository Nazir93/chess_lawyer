import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import type { RatingLeaderboardRow } from "@lcc/contracts";
import {
  AppHeader,
  Button,
  EmptyState,
  RatingRow,
  SkeletonRow,
  TabBar,
  navigateWithTransition,
} from "@lcc/ui";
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
        onBack={() => navigateWithTransition(() => setCatalogUserId(null), "back")}
        initialUserId={catalogUserId}
      />
    );
  }

  return (
    <div className="app-shell">
      <AppHeader title={t("clubRating.title")} />
      <p className="muted club-rating-disclaimer">{t("clubRating.disclaimer")}</p>

      {items.length > 0 ? (
        <p className="home-section-label">
          {nextCursor
            ? t("clubRating.countLabelMore", { count: items.length })
            : t("clubRating.countLabel", { count: items.length })}
        </p>
      ) : null}

      {error ? <EmptyState title={t("states.errorTitle")} body={error} /> : null}
      {loading && items.length === 0 ? (
        <div className="rating-list" aria-busy="true" aria-label={t("a11y.loading")}>
          {Array.from({ length: 6 }, (_, i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyState
          title={t("clubRating.emptyTitle")}
          body={t("clubRating.emptyBody")}
        />
      ) : (
        <ul className="rating-list">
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
                  <button
                    type="button"
                    className="rating-list__btn"
                    onClick={() =>
                      navigateWithTransition(
                        () => setCatalogUserId(row.userId),
                        "forward",
                      )
                    }
                  >
                    {content}
                  </button>
                ) : (
                  content
                )}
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
          {t("clubRating.loadMore")}
        </Button>
      ) : null}

      <TabBar
        active="rating"
        onChange={(id) => {
          if (id === "home") onHome();
          else if (id === "events") onEvents();
          else if (id === "profile") onProfile();
        }}
      />
    </div>
  );
}
