import { useEffect, useRef, useState, type FormEvent } from "react";
import QRCode from "qrcode";
import { t } from "@lcc/i18n";
import type { AdminSessionResponse } from "@lcc/contracts";
import { Button, TextField } from "@lcc/ui";
import {
  adminMfaSetupConfirm,
  adminMfaSetupStart,
  adminMfaVerify,
  adminPasswordLogin,
  fetchAdminSession,
} from "./api.js";
import { AuthFrame } from "./AuthFrame.js";

type Phase =
  | { kind: "boot" }
  | { kind: "login"; error?: string }
  | {
      kind: "enroll";
      enrollmentToken: string;
      secret?: string;
      otpauthUrl?: string;
      error?: string;
    }
  | { kind: "backup"; codes: string[]; mfaToken: string }
  | { kind: "challenge"; mfaToken: string; error?: string }
  | { kind: "ready"; session: AdminSessionResponse };

export function AdminGate({
  children,
}: {
  children: (session: AdminSessionResponse, signOut: () => void) => React.ReactNode;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "boot" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const session = await fetchAdminSession();
      if (cancelled) return;
      if (session.ok) {
        setPhase({ kind: "ready", session: session.data });
        return;
      }
      const { clearInviteLinksStorage } =
        await import("../invites/invite-links-storage.js");
      clearInviteLinksStorage();
      setPhase({ kind: "login" });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function applyChallenge(res: Awaited<ReturnType<typeof adminPasswordLogin>>) {
    if (!res.ok) {
      const msg =
        res.code === "admin_forbidden"
          ? t("admin.errorForbidden")
          : res.code === "login_invalid"
            ? t("admin.errorLoginInvalid")
            : res.code === "rate_limited"
              ? t("admin.errorRateLimited")
              : t("admin.errorGeneric");
      setPhase({ kind: "login", error: msg });
      return;
    }
    if (res.data.status === "mfa_enrollment_required") {
      const start = await adminMfaSetupStart(res.data.enrollmentToken);
      if (!start.ok) {
        setPhase({ kind: "login", error: t("admin.errorGeneric") });
        return;
      }
      setPhase({
        kind: "enroll",
        enrollmentToken: res.data.enrollmentToken,
        secret: start.data.secret,
        otpauthUrl: start.data.otpauthUrl,
      });
      return;
    }
    setPhase({ kind: "challenge", mfaToken: res.data.mfaToken });
  }

  async function onPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (phase.kind !== "login" || busy) return;
    const form = new FormData(e.currentTarget);
    const login = String(form.get("login") ?? "");
    const password = String(form.get("password") ?? "");
    setBusy(true);
    try {
      const res = await adminPasswordLogin({ login, password });
      await applyChallenge(res);
    } finally {
      setBusy(false);
    }
  }

  async function onEnrollConfirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (phase.kind !== "enroll") return;
    const code = new FormData(e.currentTarget).get("code");
    if (typeof code !== "string") return;
    const res = await adminMfaSetupConfirm(phase.enrollmentToken, code);
    if (!res.ok) {
      const msg =
        res.status >= 500
          ? t("admin.errorGeneric")
          : res.code === "mfa_invalid"
            ? t("admin.errorMfa")
            : t("admin.errorGeneric");
      setPhase({ ...phase, error: msg });
      return;
    }
    setPhase({
      kind: "backup",
      codes: res.data.backupCodes,
      mfaToken: res.data.mfaToken,
    });
  }

  async function onChallenge(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (phase.kind !== "challenge") return;
    const code = String(new FormData(e.currentTarget).get("code") ?? "");
    const res = await adminMfaVerify(phase.mfaToken, code);
    if (!res.ok) {
      setPhase({
        kind: "challenge",
        mfaToken: phase.mfaToken,
        error: t("admin.errorMfa"),
      });
      return;
    }
    setPhase({ kind: "ready", session: res.data });
  }

  async function signOut() {
    const { adminLogout } = await import("./api.js");
    const { clearInviteLinksStorage } =
      await import("../invites/invite-links-storage.js");
    clearInviteLinksStorage();
    await adminLogout();
    setPhase({ kind: "login" });
  }

  if (phase.kind === "boot") {
    return (
      <AuthFrame title={t("admin.loginTitle")}>
        <p className="muted">{t("auth.splashLoading")}</p>
      </AuthFrame>
    );
  }

  if (phase.kind === "ready") {
    return <>{children(phase.session, () => void signOut())}</>;
  }

  if (phase.kind === "enroll") {
    return (
      <MfaEnrollView
        otpauthUrl={phase.otpauthUrl}
        secret={phase.secret}
        error={phase.error}
        onConfirm={onEnrollConfirm}
      />
    );
  }

  if (phase.kind === "backup") {
    return (
      <AuthFrame title={t("admin.mfaBackupTitle")} body={t("admin.mfaBackupBody")}>
        <ul className="backup-codes">
          {phase.codes.map((c) => (
            <li key={c}>
              <code>{c}</code>
            </li>
          ))}
        </ul>
        <Button
          type="button"
          onClick={() => setPhase({ kind: "challenge", mfaToken: phase.mfaToken })}
        >
          {t("admin.mfaContinue")}
        </Button>
      </AuthFrame>
    );
  }

  if (phase.kind === "challenge") {
    return (
      <AuthFrame
        title={t("admin.mfaChallengeTitle")}
        body={t("admin.mfaChallengeBody")}
      >
        <form onSubmit={onChallenge} className="admin-form">
          <TextField
            label={t("admin.codePlaceholder")}
            name="code"
            autoComplete="one-time-code"
            required
          />
          <Button type="submit">{t("admin.mfaSubmit")}</Button>
        </form>
        {phase.error ? <p className="error">{phase.error}</p> : null}
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title={t("admin.loginTitle")} body={t("admin.loginBody")}>
      <form onSubmit={onPassword} className="admin-form">
        <TextField
          label={t("admin.loginLabel")}
          name="login"
          autoComplete="username"
          required
        />
        <TextField
          label={t("admin.passwordLabel")}
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
        <Button type="submit" disabled={busy}>
          {t("admin.loginSubmit")}
        </Button>
      </form>
      {phase.error ? <p className="error">{phase.error}</p> : null}
    </AuthFrame>
  );
}

function MfaEnrollView({
  otpauthUrl,
  secret,
  error,
  onConfirm,
}: {
  otpauthUrl?: string;
  secret?: string;
  error?: string;
  onConfirm: (e: FormEvent<HTMLFormElement>) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !otpauthUrl) return;
    const styles = getComputedStyle(document.documentElement);
    const dark =
      styles.getPropertyValue("--lcc-graphite").trim() ||
      styles.getPropertyValue("--lcc-fg").trim();
    const light = styles.getPropertyValue("--lcc-surface").trim();
    void QRCode.toCanvas(canvas, otpauthUrl, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark, light },
    });
  }, [otpauthUrl]);

  return (
    <AuthFrame title={t("admin.mfaEnrollTitle")} body={t("admin.mfaEnrollBody")}>
      {otpauthUrl ? (
        <div className="admin-mfa-qr">
          <p className="muted">{t("admin.mfaQrHint")}</p>
          <canvas ref={canvasRef} className="admin-mfa-qr__canvas" />
        </div>
      ) : null}
      {secret ? (
        <p className="admin-mfa-secret">
          {t("admin.mfaSecretLabel")}: <code className="break">{secret}</code>
        </p>
      ) : null}
      <form onSubmit={onConfirm} className="admin-form">
        <TextField
          label={t("admin.codePlaceholder")}
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
        />
        <Button type="submit">{t("admin.mfaConfirm")}</Button>
      </form>
      {error ? <p className="error">{error}</p> : null}
    </AuthFrame>
  );
}
