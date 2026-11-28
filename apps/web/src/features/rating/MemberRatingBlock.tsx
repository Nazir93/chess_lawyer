import { formatDateTime, t } from "@lcc/i18n";
import type {
  MemberGameHistoryItem,
  MemberRatingSummary,
  MemberTournamentHistoryItem,
} from "@lcc/contracts";
import { GameRow, MetricTiles, WdlBar } from "@lcc/ui";
import { formatRatingDelta, gameScoreLabel } from "./format.js";

export function MemberRatingBlock({
  rating,
  tournamentHistory,
  games,
}: {
  rating: MemberRatingSummary;
  tournamentHistory?: MemberTournamentHistoryItem[];
  games?: MemberGameHistoryItem[];
}) {
  return (
    <section>
      <h2>{t("clubRating.summaryTitle")}</h2>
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
          {
            label: t("clubRating.gamesLabel"),
            value: String(rating.ratedGamesCount),
          },
        ]}
      />
      {rating.provisional ? (
        <p className="muted">{t("clubRating.provisional")}</p>
      ) : null}
      <WdlBar wins={rating.wins} draws={rating.draws} losses={rating.losses} />

      {tournamentHistory && tournamentHistory.length > 0 ? (
        <>
          <h3>{t("clubRating.tournamentsTitle")}</h3>
          <ul className="event-list">
            {tournamentHistory.map((item) => (
              <li key={item.tournamentId}>
                <strong>{item.title}</strong>
                <span className="muted">
                  {formatDateTime(item.startAt)}
                  {" · "}
                  {item.ratingPolicy === "rated"
                    ? t("clubRating.rated")
                    : t("clubRating.unrated")}
                  {item.place != null
                    ? ` · ${t("clubRating.place", { place: item.place })}`
                    : ""}
                  {item.points != null
                    ? ` · ${t("clubRating.points", { points: item.points })}`
                    : ""}
                  {" · Δ "}
                  {formatRatingDelta(item.ratingDelta)}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {games && games.length > 0 ? (
        <>
          <h3>{t("clubRating.gamesTitle")}</h3>
          <ul className="event-list">
            {games.map((g, i) => {
              const selfLabel = t("clubRating.selfShort");
              const whiteName = g.color === "white" ? selfLabel : g.opponentLabel;
              const blackName = g.color === "black" ? selfLabel : g.opponentLabel;
              const resultLabel = `${gameScoreLabel(g.color, g.result)} · ${g.timeControl}`;
              return (
                <li key={`${g.tournamentId}-${g.roundNo}-${g.boardNo}-${i}`}>
                  <GameRow
                    whiteName={whiteName}
                    blackName={blackName}
                    resultLabel={resultLabel}
                  />
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </section>
  );
}
