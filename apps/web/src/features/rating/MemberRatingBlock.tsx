import { formatDateTime, t } from "@lcc/i18n";
import type {
  MemberGameHistoryItem,
  MemberRatingSummary,
  MemberTournamentHistoryItem,
} from "@lcc/contracts";
import { GameRow, MetricTiles, WdlBar } from "@lcc/ui";
import { countFirstPlaces } from "./first-places.js";
import { formatRatingDelta, gameScoreLabel, winRatePct } from "./format.js";
import { showMemberRatingStats } from "./member-rating-visibility.js";

function resultScore(result: MemberGameHistoryItem["result"]): string {
  if (result === "win") return t("clubRating.scoreWin");
  if (result === "draw") return t("clubRating.scoreDraw");
  return t("clubRating.scoreLoss");
}

export function MemberRatingBlock({
  rating,
  tournamentHistory,
  games,
  showMetrics = true,
}: {
  rating: MemberRatingSummary;
  tournamentHistory?: MemberTournamentHistoryItem[];
  games?: MemberGameHistoryItem[];
  showMetrics?: boolean;
}) {
  const places =
    tournamentHistory
      ?.map((item) => item.place)
      .filter((p): p is number => p != null) ?? [];
  const bestPlace =
    places.length > 0 ? [...places].sort((a, b) => a - b)[0] : undefined;
  const medals = countFirstPlaces(places);

  const showStats = showMemberRatingStats({
    ratedGamesCount: rating.ratedGamesCount,
    tournamentsCount: rating.tournamentsCount,
  });

  return (
    <section className="member-rating">
      {showMetrics ? (
        <MetricTiles
          items={[
            {
              label: t("clubRating.ratingLabel"),
              value: String(rating.rating),
            },
            {
              label: t("clubRating.deltaLabel"),
              value: formatRatingDelta(rating.delta),
            },
          ]}
        />
      ) : null}
      {rating.provisional ? (
        <p className="muted">{t("clubRating.provisional")}</p>
      ) : null}

      {showStats ? (
        <article className="home-card member-rating__stats">
          <WdlBar
            wins={rating.wins}
            draws={rating.draws}
            losses={rating.losses}
            gamesLabel={t("clubRating.gamesCount", {
              count: rating.ratedGamesCount,
            })}
            winRateLabel={t("clubRating.winRate", {
              pct: winRatePct(rating.wins, rating.draws, rating.losses),
            })}
          />
          <div className="member-rating__tournaments-line">
            <div>
              <strong>
                {t("clubRating.tournamentsCount", {
                  count: rating.tournamentsCount,
                })}
              </strong>
              {bestPlace != null ? (
                <p className="muted">
                  {t("clubRating.bestPlace", { place: bestPlace })}
                </p>
              ) : null}
            </div>
            {medals > 0 ? (
              <p className="member-rating__medals">
                {t("plurals.medals", { count: medals })}
              </p>
            ) : null}
          </div>
        </article>
      ) : null}

      {tournamentHistory && tournamentHistory.length > 0 ? (
        <section className="home-card">
          <p className="home-section-label">{t("clubRating.tournamentsTitle")}</p>
          <ul className="member-rating__list">
            {tournamentHistory.map((item) => (
              <li key={item.tournamentId} className="member-rating__tour">
                <strong>{item.title}</strong>
                <span className="muted">
                  {formatDateTime(item.startAt, {
                    day: "numeric",
                    month: "long",
                  })}
                  {" · "}
                  {item.ratingPolicy === "rated"
                    ? t("clubRating.rated")
                    : t("clubRating.unrated")}
                </span>
                <span className="member-rating__tour-meta">
                  {item.place != null
                    ? t("clubRating.place", { place: item.place })
                    : null}
                  {item.points != null
                    ? `${item.place != null ? " · " : ""}${t("clubRating.points", {
                        points: item.points,
                      })}`
                    : null}
                  {" · Δ "}
                  {formatRatingDelta(item.ratingDelta)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {games && games.length > 0 ? (
        <section className="home-card">
          <p className="home-section-label">{t("clubRating.gamesTitle")}</p>
          <ul className="member-rating__list">
            {games.map((g, i) => {
              const selfLabel = t("clubRating.selfShort");
              const whiteName = g.color === "white" ? selfLabel : g.opponentLabel;
              const blackName = g.color === "black" ? selfLabel : g.opponentLabel;
              const resultLabel = `${gameScoreLabel(g.color, g.result)} · ${g.timeControl}`;
              const scoreClass =
                g.result === "win"
                  ? "member-rating__score--win"
                  : g.result === "loss"
                    ? "member-rating__score--loss"
                    : "member-rating__score--draw";
              return (
                <li key={`${g.tournamentId}-${g.roundNo}-${g.boardNo}-${i}`}>
                  <div className="member-rating__game">
                    <GameRow
                      whiteName={whiteName}
                      blackName={blackName}
                      resultLabel={resultLabel}
                    />
                    <span className={`member-rating__score ${scoreClass}`}>
                      {resultScore(g.result)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </section>
  );
}
