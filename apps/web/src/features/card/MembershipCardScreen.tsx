import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { t } from "@lcc/i18n";
import type { MembershipCard } from "@lcc/contracts";
import { AppHeader, Button, EmptyState } from "@lcc/ui";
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
  }

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => {
      void refresh();
    }, 25_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const token = card?.qrToken;
    if (!canvas || !token) return;
    void QRCode.toCanvas(canvas, token, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: "M",
    });
  }, [card?.qrToken]);

  if (error && !card) {
    return (
      <div className="app-shell">
        <AppHeader title={t("card.title")} onBack={onBack} />
        <EmptyState title={t("states.errorTitle")} body={error} />
        <Button type="button" onClick={() => void refresh()}>
          {t("actions.retry")}
        </Button>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <AppHeader title={t("card.title")} onBack={onBack} />

      {card ? (
        <article className="membership-card">
          <p className="membership-card__eyebrow">{t("brand.name")}</p>
          <h2 className="membership-card__name">{card.displayName}</h2>
          <p className="membership-card__meta">
            {card.membershipNumber}
            {card.honorary ? ` · ${t("profile.honorary")}` : ""}
          </p>
          <p className="membership-card__status">{t("card.statusActive")}</p>
          <div className="membership-card__qr">
            <canvas ref={canvasRef} aria-label={t("card.qrLabel")} />
          </div>
          {error ? <p className="error">{error}</p> : null}
          <p className="muted membership-card__expires">
            {t("card.expires", {
              time: new Date(card.expiresAt).toLocaleTimeString("ru-RU"),
            })}
          </p>
          <Button type="button" variant="secondary" onClick={() => void refresh()}>
            {t("card.refresh")}
          </Button>
        </article>
      ) : (
        <p className="muted">{t("auth.splashLoading")}</p>
      )}
    </div>
  );
}
