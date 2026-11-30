import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import { Button, EmptyState, ErrorState, OfflineState, Spinner } from "@lcc/ui";
import { fileUrl, listCatalogMembers } from "../catalog/api.js";
import type { ClockOpponent } from "./clock-machine.js";

type Props = {
  selfUserId: string | null;
  onSelect: (opponent: ClockOpponent) => void;
  onClose: () => void;
};

type Phase =
  | { kind: "loading" }
  | {
      kind: "ready";
      items: Array<{
        userId: string;
        displayName: string;
        avatarUrl: string | null;
      }>;
      nextCursor: string | null;
    }
  | { kind: "error"; network?: boolean; message: string };

export function OpponentPicker({ selfUserId, onSelect, onClose }: Props) {
  const [q, setQ] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    const handle = window.setTimeout(() => {
      void (async () => {
        setPhase({ kind: "loading" });
        const res = await listCatalogMembers({ q: q.trim() || undefined });
        if (cancelled) return;
        if (!res.ok) {
          setPhase({
            kind: "error",
            network: res.network,
            message: res.message,
          });
          return;
        }
        const items = res.data.items
          .filter((row) => row.userId !== selfUserId)
          .map((row) => ({
            userId: row.userId,
            displayName: row.displayName,
            avatarUrl: fileUrl(row.avatarUrl),
          }));
        setPhase({
          kind: "ready",
          items,
          nextCursor: res.data.nextCursor,
        });
      })();
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [q, selfUserId]);

  return (
    <div className="clock-sheet" role="dialog" aria-label={t("clock.pickOpponent")}>
      <header className="clock-sheet-header">
        <h2>{t("clock.pickOpponent")}</h2>
        <Button type="button" variant="ghost" onClick={onClose}>
          {t("actions.back")}
        </Button>
      </header>
      <label className="clock-search">
        <span className="sr-only">{t("catalog.search")}</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("catalog.search")}
        />
      </label>
      {phase.kind === "loading" ? <Spinner /> : null}
      {phase.kind === "error" && phase.network ? <OfflineState /> : null}
      {phase.kind === "error" && !phase.network ? <ErrorState /> : null}
      {phase.kind === "ready" && phase.items.length === 0 ? (
        <EmptyState title={t("catalog.emptyTitle")} body={t("catalog.emptyBody")} />
      ) : null}
      {phase.kind === "ready" ? (
        <ul className="clock-pick-list">
          {phase.items.map((row) => (
            <li key={row.userId}>
              <button
                type="button"
                className="clock-pick-row"
                onClick={() =>
                  onSelect({
                    userId: row.userId,
                    displayName: row.displayName,
                    avatarUrl: row.avatarUrl,
                  })
                }
              >
                {row.avatarUrl ? (
                  <img src={row.avatarUrl} alt="" className="clock-pick-avatar" />
                ) : (
                  <span className="clock-pick-avatar placeholder" />
                )}
                <span>{row.displayName}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
