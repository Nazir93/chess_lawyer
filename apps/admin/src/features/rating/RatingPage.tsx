import { useEffect, useMemo, useState } from "react";
import { t } from "@lcc/i18n";
import type {
  EventListItem,
  RatingLeaderboardRow,
  RatingLedgerEntry,
} from "@lcc/contracts";
import { Button } from "@lcc/ui";
import { listAdminEvents } from "../events/api.js";
import { MemberPicker } from "../members/MemberPicker.js";
import { listAllActiveMembers } from "../members/api.js";
import { listLeaderboard, listRatingLedger, recalculateRating } from "./api.js";

type Tab = "board" | "ledger";

export function RatingPage() {
  const [tab, setTab] = useState<Tab>("board");
  const [board, setBoard] = useState<RatingLeaderboardRow[]>([]);
  const [boardCursor, setBoardCursor] = useState<string | null>(null);
  const [boardQuery, setBoardQuery] = useState("");
  const [items, setItems] = useState<RatingLedgerEntry[]>([]);
  const [memberId, setMemberId] = useState("");
  const [memberLabels, setMemberLabels] = useState<Record<string, string>>({});
  const [limit, setLimit] = useState("50");
  const [tournamentId, setTournamentId] = useState("");
  const [tournaments, setTournaments] = useState<EventListItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const tournamentOptions = useMemo(
    () => tournaments.filter((e) => e.type === "tournament"),
    [tournaments],
  );

  const filteredBoard = useMemo(() => {
    const needle = boardQuery.trim().toLowerCase();
    if (!needle) return board;
    return board.filter((row) => row.displayName.toLowerCase().includes(needle));
  }, [board, boardQuery]);

  async function loadBoard(reset = true) {
    setLoading(true);
    setError(null);
    const res = await listLeaderboard({
      limit: 100,
      cursor: reset ? null : boardCursor,
    });
    setLoading(false);
    if (!res.ok) {
      setError(t("admin.ratingLoadError"));
      return;
    }
    setBoard((prev) => (reset ? res.data.items : [...prev, ...res.data.items]));
    setBoardCursor(res.data.nextCursor);
  }

  async function loadLedger() {
    setLoading(true);
    setError(null);
    const lim = Number(limit);
    const res = await listRatingLedger({
      memberId: memberId.trim() || undefined,
      limit: Number.isFinite(lim) ? lim : 50,
    });
    setLoading(false);
    if (!res.ok) {
      setError(t("admin.ratingLoadError"));
      return;
    }
    setItems(res.data.items);
  }

  useEffect(() => {
    void loadBoard(true);
    void (async () => {
      const [eventsRes, membersRes] = await Promise.all([
        listAdminEvents(),
        listAllActiveMembers(),
      ]);
      if (eventsRes.ok) {
        setTournaments(
          eventsRes.data.items.filter(
            (ev) => ev.status !== "cancelled" && ev.type === "tournament",
          ),
        );
      }
      if (membersRes.ok) {
        const map: Record<string, string> = {};
        for (const m of membersRes.data.items) {
          map[m.id] = `${m.displayName ?? "—"} · ${m.number}`;
        }
        setMemberLabels(map);
      }
    })();
  }, []);

  useEffect(() => {
    if (tab === "ledger") void loadLedger();
  }, [tab]);

  async function onRecalculate() {
    const id = tournamentId.trim();
    if (!id) return;
    const label = tournamentOptions.find((e) => e.id === id)?.title ?? id.slice(0, 8);
    if (!window.confirm(t("admin.ratingRecalcConfirm", { title: label }))) {
      return;
    }
    setBusy(true);
    setError(null);
    setToast(null);
    const res = await recalculateRating(id);
    setBusy(false);
    if (!res.ok) {
      setError(t("admin.ratingActionError"));
      return;
    }
    setToast(t("admin.ratingRecalculated"));
    await Promise.all([loadBoard(true), loadLedger()]);
  }

  function tournamentLabel(id: string): string {
    const ev = tournamentOptions.find((e) => e.id === id);
    return ev ? ev.title : id.slice(0, 8);
  }

  return (
    <div className="admin-panel rating-page stack">
      <h2>{t("admin.ratingTitle")}</h2>
      <p className="muted">{t("admin.ratingHint")}</p>

      <div className="admin-filters admin-tabs">
        <button
          type="button"
          aria-pressed={tab === "board"}
          onClick={() => setTab("board")}
        >
          {t("admin.ratingTabBoard")}
        </button>
        <button
          type="button"
          aria-pressed={tab === "ledger"}
          onClick={() => setTab("ledger")}
        >
          {t("admin.ratingTabLedger")}
        </button>
      </div>

      <div className="admin-form-row">
        <label className="admin-field">
          {t("admin.ratingPickTournament")}
          <select
            value={tournamentId}
            onChange={(e) => setTournamentId(e.target.value)}
          >
            <option value="">—</option>
            {tournamentOptions.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
        </label>
        <Button
          type="button"
          onClick={() => void onRecalculate()}
          disabled={busy || !tournamentId.trim()}
        >
          {t("admin.ratingRecalculate")}
        </Button>
      </div>

      {error ? <p className="error">{error}</p> : null}
      {toast ? <p className="toast">{toast}</p> : null}

      {tab === "board" ? (
        <>
          <label className="admin-field">
            {t("admin.ratingSearch")}
            <input
              value={boardQuery}
              onChange={(e) => setBoardQuery(e.target.value)}
              placeholder={t("admin.pickerMemberHint")}
            />
          </label>
          {loading ? (
            <p className="muted">{t("a11y.loading")}</p>
          ) : filteredBoard.length === 0 ? (
            <p className="muted">{t("admin.ratingEmpty")}</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t("admin.ratingRank")}</th>
                  <th>{t("admin.ratingMember")}</th>
                  <th>{t("admin.ratingValue")}</th>
                  <th>{t("admin.ratingDeltaCol")}</th>
                  <th>{t("admin.ratingGames")}</th>
                  <th>{t("admin.ratingTournaments")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredBoard.map((row) => (
                  <tr key={row.membershipId}>
                    <td>{row.rank}</td>
                    <td>
                      {row.displayName}
                      {row.provisional ? (
                        <span className="muted">
                          {" "}
                          · {t("admin.membersRatingProvisional")}
                        </span>
                      ) : null}
                    </td>
                    <td>{row.rating}</td>
                    <td>
                      {row.delta == null
                        ? "—"
                        : row.delta > 0
                          ? `+${row.delta}`
                          : row.delta}
                    </td>
                    <td>{row.ratedGamesCount}</td>
                    <td>{row.tournamentsCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {boardCursor ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => void loadBoard(false)}
            >
              {t("admin.membersLoadMore")}
            </Button>
          ) : null}
        </>
      ) : (
        <>
          <div className="admin-form-row">
            <MemberPicker
              label={t("admin.ratingFilterMember")}
              value={memberId}
              onChange={(id) => setMemberId(id)}
              valueKind="membershipId"
            />
            <label className="admin-field">
              {t("admin.ratingFilterLimit")}
              <input
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                inputMode="numeric"
              />
            </label>
            <Button
              type="button"
              variant="secondary"
              onClick={() => void loadLedger()}
              disabled={loading}
            >
              {t("admin.ratingReload")}
            </Button>
          </div>
          {loading ? (
            <p className="muted">{t("a11y.loading")}</p>
          ) : items.length === 0 ? (
            <p className="muted">{t("admin.ratingEmpty")}</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t("admin.ratingAt")}</th>
                  <th>{t("admin.ratingMember")}</th>
                  <th>{t("admin.ratingTournament")}</th>
                  <th>{t("admin.ratingOld")}</th>
                  <th>{t("admin.ratingDelta")}</th>
                  <th>{t("admin.ratingNew")}</th>
                  <th>{t("admin.ratingFormula")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id}>
                    <td>{new Date(row.calculatedAt).toLocaleString("ru-RU")}</td>
                    <td>
                      {row.memberId
                        ? (memberLabels[row.memberId] ?? row.memberId.slice(0, 8))
                        : "—"}
                    </td>
                    <td>{tournamentLabel(row.tournamentId)}</td>
                    <td>{row.oldRating}</td>
                    <td>{row.delta > 0 ? `+${row.delta}` : row.delta}</td>
                    <td>{row.newRating}</td>
                    <td>{row.formulaVersion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}
