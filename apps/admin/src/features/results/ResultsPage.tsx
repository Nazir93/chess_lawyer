import { useEffect, useMemo, useState } from "react";
import { t } from "@lcc/i18n";
import type {
  EventListItem,
  EventParticipant,
  GameResult,
  TournamentAdminDetail,
} from "@lcc/contracts";
import { Button, SelectMenu, StandingsRow } from "@lcc/ui";
import { AdminFileField } from "../../components/AdminFileField.js";
import { listAdminEvents, listParticipants } from "../events/api.js";
import {
  getTournament,
  importTournamentCsv,
  publishTournament,
  putTournamentGames,
  submitTournament,
  validateTournament,
} from "./api.js";
import {
  filterRowsByRound,
  roundOptionsFrom,
  standingDisplayName,
} from "./results-desk.js";

type DraftRow = {
  roundNo: string;
  boardNo: string;
  whiteMemberId: string;
  blackMemberId: string;
  result: GameResult;
};

const RESULTS: GameResult[] = [
  "white_win",
  "black_win",
  "draw",
  "forfeit_white",
  "forfeit_black",
  "bye",
];

function emptyRow(roundNo = "1"): DraftRow {
  return {
    roundNo,
    boardNo: "1",
    whiteMemberId: "",
    blackMemberId: "",
    result: "white_win",
  };
}

function systemLabel(system: string): string {
  switch (system) {
    case "swiss":
      return t("admin.eventsSystemSwiss");
    case "round_robin":
      return t("admin.eventsSystemRoundRobin");
    case "free_play":
      return t("admin.eventsSystemFreePlay");
    default:
      return system;
  }
}

function eventStatusLabel(status: string): string {
  switch (status) {
    case "draft":
      return t("status.event.draft");
    case "published":
      return t("status.event.published");
    case "registration_closed":
      return t("status.event.registration_closed");
    case "completed":
      return t("status.event.completed");
    case "cancelled":
      return t("status.event.cancelled");
    default:
      return status;
  }
}

export function ResultsPage({
  initialEventId,
}: {
  initialEventId?: string;
} = {}) {
  const [events, setEvents] = useState<EventListItem[]>([]);
  const [eventId, setEventId] = useState(initialEventId ?? "");
  const [detail, setDetail] = useState<TournamentAdminDetail | null>(null);
  const [participants, setParticipants] = useState<EventParticipant[]>([]);
  const [rows, setRows] = useState<DraftRow[]>([emptyRow()]);
  const [roundFilter, setRoundFilter] = useState<string>("all");
  const [csv, setCsv] = useState(
    "round,board,white_membership_number,black_membership_number,result\n",
  );
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const tournamentEvents = useMemo(
    () => events.filter((e) => e.type === "tournament"),
    [events],
  );

  const roundOptions = useMemo(
    () => roundOptionsFrom(rows, detail?.tournament.rounds ?? null),
    [rows, detail],
  );

  const visibleRows = useMemo(
    () => filterRowsByRound(rows, roundFilter),
    [rows, roundFilter],
  );

  const participantOptions = useMemo(
    () => [
      { value: "", label: "—" },
      ...participants.map((p) => ({
        value: p.memberId,
        label: `${p.membershipNumber} · ${p.displayName}`,
      })),
    ],
    [participants],
  );

  useEffect(() => {
    void (async () => {
      const res = await listAdminEvents();
      if (!res.ok) {
        setError(t("admin.eventsLoadError"));
        return;
      }
      setEvents(
        res.data.items.filter(
          (ev) => ev.status !== "cancelled" && ev.type === "tournament",
        ),
      );
      if (initialEventId) {
        void openEvent(initialEventId);
      }
    })();
  }, [initialEventId]);

  async function openEvent(id: string) {
    setEventId(id);
    setError(null);
    setToast(null);
    setRoundFilter("all");
    setLoading(true);
    const [tournamentRes, parts] = await Promise.all([
      getTournament(id),
      listParticipants(id),
    ]);
    setLoading(false);
    if (!tournamentRes.ok) {
      setDetail(null);
      setError(t("admin.resultsLoadError"));
      return;
    }
    setDetail(tournamentRes.data);
    if (parts.ok) setParticipants(parts.data.items);
    if (tournamentRes.data.games && tournamentRes.data.games.length > 0) {
      setRows(
        tournamentRes.data.games.map((g) => ({
          roundNo: g.roundNo == null ? "" : String(g.roundNo),
          boardNo: g.boardNo == null ? "" : String(g.boardNo),
          whiteMemberId: g.whiteMemberId ?? "",
          blackMemberId: g.blackMemberId ?? "",
          result: g.result,
        })),
      );
    } else {
      setRows([emptyRow()]);
    }
  }

  function updateRow(idx: number, patch: Partial<DraftRow>) {
    setRows((prev) => {
      const next = [...prev];
      const cur = next[idx];
      if (!cur) return prev;
      next[idx] = { ...cur, ...patch };
      return next;
    });
  }

  async function onSaveGames() {
    if (!eventId) return;
    setError(null);
    const games = rows.map((r) => ({
      roundNo: r.roundNo.trim() === "" ? null : Number(r.roundNo),
      boardNo: r.boardNo.trim() === "" ? null : Number(r.boardNo),
      whiteMemberId: r.whiteMemberId || null,
      blackMemberId: r.result === "bye" ? null : r.blackMemberId || null,
      result: r.result,
    }));
    const res = await putTournamentGames(eventId, { games });
    if (!res.ok) {
      setError(t("admin.resultsActionError"));
      return;
    }
    setDetail(res.data);
    setToast(t("admin.resultsSaved"));
  }

  async function onImport() {
    if (!eventId) return;
    setError(null);
    const res = await importTournamentCsv(eventId, csv);
    if (!res.ok) {
      const issueLines = res.issues
        ?.map((i) =>
          typeof i.index === "number"
            ? `${t("admin.resultsCsvRow", { row: String(i.index + 1) })}: ${i.message}`
            : i.message,
        )
        .filter(Boolean);
      setError(
        issueLines && issueLines.length > 0
          ? issueLines.join("; ")
          : t("admin.resultsCsvError"),
      );
      return;
    }
    setDetail(res.data);
    if (res.data.games) {
      setRows(
        res.data.games.map((g) => ({
          roundNo: g.roundNo == null ? "" : String(g.roundNo),
          boardNo: g.boardNo == null ? "" : String(g.boardNo),
          whiteMemberId: g.whiteMemberId ?? "",
          blackMemberId: g.blackMemberId ?? "",
          result: g.result,
        })),
      );
    }
    setToast(t("admin.resultsImported"));
  }

  async function onValidate() {
    if (!eventId) return;
    const res = await validateTournament(eventId);
    if (!res.ok) {
      setError(t("admin.resultsActionError"));
      return;
    }
    if (!res.data.ok) {
      setError(
        res.data.issues.map((i) => i.message).join("; ") ||
          t("admin.resultsValidationFailed"),
      );
      return;
    }
    setToast(t("admin.resultsValidationOk"));
  }

  async function onSubmit() {
    if (!eventId) return;
    const res = await submitTournament(eventId);
    if (!res.ok) {
      setError(t("admin.resultsActionError"));
      return;
    }
    setDetail(res.data);
    setToast(t("admin.resultsSubmitted"));
  }

  async function onPublish() {
    if (!eventId) return;
    const res = await publishTournament(eventId);
    if (!res.ok) {
      setError(t("admin.resultsActionError"));
      return;
    }
    setDetail(res.data);
    setToast(t("admin.resultsPublished"));
  }

  function onCsvFile(file: File | null) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      setCsv(text);
    };
    reader.readAsText(file);
  }

  const defaultRoundForAdd =
    roundFilter !== "all" ? roundFilter : (roundOptions[0] ?? "1");

  return (
    <div className="stack admin-panel results-page">
      <p className="muted">{t("admin.resultsHint")}</p>
      {error ? <p className="error">{error}</p> : null}
      {toast ? <p className="toast">{toast}</p> : null}

      <label className="admin-field">
        {t("admin.resultsPickEvent")}
        <SelectMenu
          value={eventId}
          onValueChange={(id) => {
            if (id) void openEvent(id);
            else {
              setEventId("");
              setDetail(null);
            }
          }}
          options={[
            { value: "", label: t("admin.resultsPickPlaceholder") },
            ...tournamentEvents.map((ev) => ({
              value: ev.id,
              label: `${ev.title} · ${eventStatusLabel(ev.status)}`,
            })),
          ]}
        />
      </label>

      {loading ? <p className="muted">{t("a11y.loading")}</p> : null}

      {detail ? (
        <>
          <div className="results-status-banner" role="status">
            <p>
              <strong>{t("admin.resultsStatus")}:</strong>{" "}
              {t(`status.tournament.${detail.tournament.status}`)} ·{" "}
              {systemLabel(detail.tournament.system)} · {detail.tournament.timeControl}{" "}
              ·{" "}
              {t("admin.resultsRoundsCount", {
                count: detail.tournament.rounds,
              })}
            </p>
            <p className="muted">{t("admin.resultsStatusBannerHint")}</p>
          </div>

          <div className="results-desk">
            <section className="stack results-desk__entry">
              <h3>{t("admin.resultsGames")}</h3>
              <div
                className="results-round-tabs"
                role="tablist"
                aria-label={t("admin.resultsRoundFilter")}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={roundFilter === "all"}
                  className={
                    roundFilter === "all"
                      ? "results-round-tab results-round-tab--active"
                      : "results-round-tab"
                  }
                  onClick={() => setRoundFilter("all")}
                >
                  {t("admin.resultsRoundAll")}
                </button>
                {roundOptions.map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="tab"
                    aria-selected={roundFilter === n}
                    className={
                      roundFilter === n
                        ? "results-round-tab results-round-tab--active"
                        : "results-round-tab"
                    }
                    onClick={() => setRoundFilter(n)}
                  >
                    {t("admin.resultsRoundTab", { n })}
                  </button>
                ))}
              </div>

              {visibleRows.length === 0 ? (
                <p className="muted">{t("admin.resultsRoundEmpty")}</p>
              ) : (
                visibleRows.map(({ row, idx }) => (
                  <div key={idx} className="results-game-row">
                    <label className="results-game-row__round">
                      {t("admin.resultsRound")}
                      <input
                        inputMode="numeric"
                        value={row.roundNo}
                        onChange={(e) => updateRow(idx, { roundNo: e.target.value })}
                      />
                    </label>
                    <label className="results-game-row__board">
                      {t("admin.resultsBoard")}
                      <input
                        inputMode="numeric"
                        value={row.boardNo}
                        onChange={(e) => updateRow(idx, { boardNo: e.target.value })}
                      />
                    </label>
                    <label className="results-game-row__player">
                      {t("admin.resultsWhite")}
                      <SelectMenu
                        value={row.whiteMemberId}
                        onValueChange={(v) => updateRow(idx, { whiteMemberId: v })}
                        options={participantOptions}
                      />
                    </label>
                    <label className="results-game-row__player">
                      {t("admin.resultsBlack")}
                      <SelectMenu
                        value={row.blackMemberId}
                        disabled={row.result === "bye"}
                        onValueChange={(v) => updateRow(idx, { blackMemberId: v })}
                        options={participantOptions}
                      />
                    </label>
                    <label className="results-game-row__result">
                      {t("admin.resultsResult")}
                      <SelectMenu
                        value={row.result}
                        onValueChange={(v) =>
                          updateRow(idx, { result: v as GameResult })
                        }
                        options={RESULTS.map((r) => ({
                          value: r,
                          label: t(`admin.resultsResult_${r}`),
                        }))}
                      />
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      className="results-game-row__remove"
                      onClick={() => setRows(rows.filter((_, i) => i !== idx))}
                    >
                      {t("actions.remove")}
                    </Button>
                  </div>
                ))
              )}
              <div className="results-actions">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setRows([...rows, emptyRow(defaultRoundForAdd)])}
                >
                  {t("admin.resultsAddGame")}
                </Button>
                <Button type="button" onClick={() => void onSaveGames()}>
                  {t("admin.resultsSaveGames")}
                </Button>
              </div>
            </section>

            <section className="stack results-desk__standings">
              <h3>{t("admin.resultsStandings")}</h3>
              {detail.standings.length === 0 ? (
                <p className="muted">{t("admin.resultsStandingsEmpty")}</p>
              ) : (
                <ul className="results-standings-list">
                  {detail.standings.map((s) => (
                    <li key={s.memberId}>
                      <StandingsRow
                        rank={s.place}
                        name={standingDisplayName(s, participants)}
                        rating={s.rating}
                        ratingDelta={s.ratingDelta}
                        pointsLabel={String(s.points)}
                        wdlLabel={`+${s.wins} =${s.draws} −${s.losses}`}
                        medal={s.place <= 3}
                        avatarSrc={s.avatarUrl}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="stack">
            <h3>{t("admin.resultsCsv")}</h3>
            <p className="muted">{t("admin.resultsCsvHint")}</p>
            <AdminFileField
              label={t("admin.resultsCsvFile")}
              accept=".csv,text/csv"
              onFile={(file) => onCsvFile(file)}
            />
            <label className="admin-field">
              <textarea
                rows={6}
                cols={1}
                value={csv}
                onChange={(e) => setCsv(e.target.value)}
              />
            </label>
            <div className="results-actions">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  const header =
                    "round,board,white_membership_number,black_membership_number,result\n";
                  const sample = participants
                    .slice(0, 2)
                    .map((p, i) =>
                      i === 0
                        ? `1,1,${p.membershipNumber},${participants[1]?.membershipNumber ?? ""},white_win`
                        : "",
                    )
                    .filter(Boolean)
                    .join("\n");
                  const blob = new Blob([header + (sample ? `${sample}\n` : "")], {
                    type: "text/csv;charset=utf-8",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `tournament-${eventId.slice(0, 8)}-template.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                {t("admin.resultsCsvTemplate")}
              </Button>
              <Button type="button" variant="secondary" onClick={() => void onImport()}>
                {t("admin.resultsImport")}
              </Button>
            </div>
            <p className="muted">{t("admin.resultsPairingDeferred")}</p>
          </section>

          <section className="stack">
            <h3>{t("admin.resultsActions")}</h3>
            <div className="results-actions results-actions--publish">
              <Button
                type="button"
                variant="secondary"
                onClick={() => void onValidate()}
              >
                {t("admin.resultsValidate")}
              </Button>
              <Button type="button" variant="secondary" onClick={() => void onSubmit()}>
                {t("admin.resultsSubmit")}
              </Button>
              <Button type="button" onClick={() => void onPublish()}>
                {t("admin.resultsPublish")}
              </Button>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
