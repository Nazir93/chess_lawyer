import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import type { RatingLedgerEntry } from "@lcc/contracts";
import { Button } from "@lcc/ui";
import { listRatingLedger, recalculateRating } from "./api.js";

export function RatingPage() {
  const [items, setItems] = useState<RatingLedgerEntry[]>([]);
  const [memberId, setMemberId] = useState("");
  const [limit, setLimit] = useState("50");
  const [tournamentId, setTournamentId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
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
    void load();
    // initial load only
  }, []);

  async function onRecalculate() {
    const id = tournamentId.trim();
    if (!id) return;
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
    await load();
  }

  return (
    <div className="admin-panel rating-page stack">
      <h2>{t("admin.ratingTitle")}</h2>
      <p className="muted">{t("admin.ratingHint")}</p>

      <div className="admin-form-row">
        <label className="admin-field">
          {t("admin.ratingFilterMember")}
          <input
            value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
            placeholder="uuid"
          />
        </label>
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
          onClick={() => void load()}
          disabled={loading}
        >
          {t("admin.ratingReload")}
        </Button>
      </div>

      <div className="admin-form-row">
        <label className="admin-field">
          {t("admin.ratingTournamentId")}
          <input
            value={tournamentId}
            onChange={(e) => setTournamentId(e.target.value)}
            placeholder="uuid"
          />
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
                  <code>{row.memberId?.slice(0, 8) ?? "—"}</code>
                </td>
                <td>
                  <code>{row.tournamentId.slice(0, 8)}</code>
                </td>
                <td>{row.oldRating}</td>
                <td>{row.delta > 0 ? `+${row.delta}` : row.delta}</td>
                <td>{row.newRating}</td>
                <td>{row.formulaVersion}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
