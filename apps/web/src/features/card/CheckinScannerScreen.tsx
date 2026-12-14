import { useEffect, useRef, useState } from "react";
import { t } from "@lcc/i18n";
import type { CheckinVerifyResponse } from "@lcc/contracts";
import { AppHeader, Button, EmptyState } from "@lcc/ui";
import { fetchMe, getEventTitle, verifyCheckin } from "./api.js";

type EventOption = { id: string; title: string };

export function CheckinScannerScreen({ onBack }: { onBack: () => void }) {
  const [events, setEvents] = useState<EventOption[]>([]);
  const [eventId, setEventId] = useState("");
  const [token, setToken] = useState("");
  const [result, setResult] = useState<CheckinVerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    void (async () => {
      const me = await fetchMe();
      if (!me.ok) {
        setError(t("checkin.loadError"));
        return;
      }
      const isAdmin = me.data.roles.some(
        (r) =>
          r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin"),
      );
      const scoped = me.data.roles.filter(
        (r) => r.role === "organizer" && r.scopeType === "event" && r.scopeId,
      );
      const ids = scoped.map((r) => r.scopeId!).filter(Boolean);
      const unique = [...new Set(ids)];
      const options: EventOption[] = [];
      for (const id of unique) {
        const ev = await getEventTitle(id);
        options.push({
          id,
          title: ev.ok ? ev.data.title : id.slice(0, 8),
        });
      }
      if (isAdmin && options.length === 0) {
        setError(t("checkin.adminPickHint"));
      }
      setEvents(options);
      if (options[0]) setEventId(options[0].id);
    })();

    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  async function startCamera() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const Detector = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
          };
        }
      ).BarcodeDetector;
      if (!Detector || !videoRef.current) {
        setError(t("checkin.cameraFallback"));
        return;
      }
      const detector = new Detector({ formats: ["qr_code"] });
      const tick = async () => {
        if (!videoRef.current || !streamRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          const value = codes[0]?.rawValue;
          if (value) {
            setToken(value);
            await onVerify(value);
            return;
          }
        } catch {
          /* keep scanning */
        }
        window.setTimeout(() => void tick(), 500);
      };
      void tick();
    } catch {
      setError(t("checkin.cameraFallback"));
    }
  }

  async function onVerify(raw?: string) {
    const useToken = (raw ?? token).trim();
    if (!eventId || !useToken) {
      setError(t("checkin.needEventToken"));
      return;
    }
    setBusy(true);
    setResult(null);
    setError(null);
    const res = await verifyCheckin({ eventId, token: useToken });
    setBusy(false);
    if (!res.ok) {
      setError(
        res.status === 400
          ? t("checkin.tokenBad")
          : res.status === 403
            ? t("checkin.forbidden")
            : t("checkin.verifyError"),
      );
      return;
    }
    setResult(res.data);
  }

  return (
    <div className="app-shell checkin-scanner">
      <AppHeader title={t("checkin.title")} onBack={onBack} />

      {error ? <EmptyState title={t("states.errorTitle")} body={error} /> : null}

      <label className="profile-field checkin-field">
        {t("checkin.event")}
        {events.length > 0 ? (
          <select value={eventId} onChange={(e) => setEventId(e.target.value)}>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
        ) : (
          <input
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            placeholder="event UUID"
          />
        )}
      </label>

      <label className="profile-field checkin-field">
        {t("checkin.tokenManual")}
        <textarea
          value={token}
          onChange={(e) => setToken(e.target.value)}
          rows={3}
          autoComplete="off"
        />
      </label>
      <Button type="button" disabled={busy || !eventId} onClick={() => void onVerify()}>
        {t("checkin.verify")}
      </Button>

      <p className="muted checkin-camera-hint">{t("checkin.cameraOptional")}</p>
      <video
        ref={videoRef}
        muted
        playsInline
        className="checkin-video"
        style={{ width: "100%", maxHeight: 240, background: "var(--lcc-graphite)" }}
      />
      <Button type="button" variant="secondary" onClick={() => void startCamera()}>
        {t("checkin.startCamera")}
      </Button>

      {result ? (
        <article
          className={
            result.outcome === "admitted"
              ? "checkin-result checkin-result--ok"
              : "checkin-result checkin-result--warn"
          }
        >
          <p>
            <strong>
              {result.outcome === "admitted"
                ? t("checkin.outcome.admitted")
                : result.outcome === "already_checked_in"
                  ? t("checkin.outcome.already")
                  : result.outcome === "not_registered"
                    ? t("checkin.outcome.notRegistered")
                    : t("checkin.outcome.suspended")}
            </strong>
          </p>
          {result.displayName ? <p>{result.displayName}</p> : null}
          {result.membershipNumber ? (
            <p className="muted">{result.membershipNumber}</p>
          ) : null}
        </article>
      ) : null}
    </div>
  );
}
