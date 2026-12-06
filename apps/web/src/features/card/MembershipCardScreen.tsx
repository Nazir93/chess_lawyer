import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { t } from "@lcc/i18n";
import type { MembershipCard } from "@lcc/contracts";
import { Button, EmptyState } from "@lcc/ui";
import { fetchMembershipCard } from "./api.js";

export function MembershipCardScreen({ onBack }: { onBack: () => void }) {
  const [card, setCard] = useState<MembershipCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  async function refresh() {
    const res = await fetchMembershipCard();
    if (!res.ok) {
      setError(res.network ? t("states.offlineBody") : t("card.loadError"));
      return;
    }
    setError(null);
    setCard(res.data);
    if (canvasRef.current) {
      await QRCode.toCanvas(canvasRef.current, res.data.qrToken, {
        width: 220,
        margin: 1,
        errorCorrectionLevel: "M",
      });
    }
  }

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => {
      void refresh();
    }, 25_000);
    return () => window.clearInterval(id);
  }, []);

  if (error && !card) {
    return (
      <div className="app-shell">
        <EmptyState title={t("states.errorTitle")} body={error} />
        <Button type="button" onClick={() => void refresh()}>
          {t("actions.retry")}
        </Button>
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
          <h1>{t("card.title")}</h1>
        </div>
      </header>

      {card ? (
        <article>
          <p>
            <strong>{card.displayName}</strong>
          </p>
          <p className="muted">
            {card.membershipNumber}
            {card.honorary ? ` · ${t("profile.honorary")}` : ""}
          </p>
          <p className="muted">{t("card.statusActive")}</p>
          <canvas ref={canvasRef} aria-label={t("card.qrLabel")} />
          <p className="muted">
            {t("card.expires", {
              time: new Date(card.expiresAt).toLocaleTimeString("ru-RU"),
            })}
          </p>
          <Button type="button" onClick={() => void refresh()}>
            {t("card.refresh")}
          </Button>
        </article>
      ) : (
        <p>{t("auth.splashLoading")}</p>
      )}
    </div>
  );
}
