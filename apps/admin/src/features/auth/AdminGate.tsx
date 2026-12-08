import { useEffect, useRef, useState, type FormEvent } from "react";
import { t } from "@lcc/i18n";
import type { AdminSessionResponse, TelegramLoginBody } from "@lcc/contracts";
import { BrandMark, Button, TextField } from "@lcc/ui";
import {
  adminMfaSetupConfirm,
  adminMfaSetupStart,
  adminMfaVerify,
  adminTelegramLogin,
  fetchAdminSession,
} from "./api.js";
import { mountTelegramLoginWidget } from "./telegram-login.js";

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
  const widgetHost = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const session = await fetchAdminSession();
      if (cancelled) return;
      if (session.ok) {
        setPhase({ kind: "ready", session: session.data });
        return;
      }
      setPhase({ kind: "login" });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (phase.kind !== "login" || !widgetHost.current) return;
    return mountTelegramLoginWidget(widgetHost.current, (user) => {
      void onTelegram(user);
    });
  }, [phase.kind]);

  async function onTelegram(user: TelegramLoginBody) {
    const res = await adminTelegramLogin(user);
    if (!res.ok) {
      const msg =
        res.code === "admin_forbidden"
          ? t("admin.errorForbidden")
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

  async function onEnrollConfirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (phase.kind !== "enroll") return;
    const code = new FormData(e.currentTarget).get("code");
    if (typeof code !== "string") return;
    const res = await adminMfaSetupConfirm(phase.enrollmentToken, code);
    if (!res.ok) {
      setPhase({ ...phase, error: t("admin.errorMfa") });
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
    await adminLogout();
    setPhase({ kind: "login" });
  }

  if (phase.kind === "boot") {
    return (
      <main className="admin-auth">
        <BrandMark />
        <p className="muted">{t("auth.splashLoading")}</p>
      </main>
    );
  }

  if (phase.kind === "ready") {
    return <>{children(phase.session, () => void signOut())}</>;
  }

  if (phase.kind === "enroll") {
    return (
      <main className="admin-auth">
        <BrandMark />
        <h1>{t("admin.mfaEnrollTitle")}</h1>
        <p className="muted">{t("admin.mfaEnrollBody")}</p>
        <div className="admin-auth__panel">
          {phase.otpauthUrl ? <p className="mono break">{phase.otpauthUrl}</p> : null}
          {phase.secret ? (
            <p>
              {t("admin.mfaSecretLabel")}: <code>{phase.secret}</code>
            </p>
          ) : null}
          <form onSubmit={onEnrollConfirm} className="admin-form">
            <TextField
              label={t("admin.codePlaceholder")}
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
            />
            <Button type="submit">{t("admin.mfaConfirm")}</Button>
          </form>
          {phase.error ? <p className="error">{phase.error}</p> : null}
        </div>
      </main>
    );
  }

  if (phase.kind === "backup") {
    return (
      <main className="admin-auth">
        <BrandMark />
        <h1>{t("admin.mfaBackupTitle")}</h1>
        <p className="muted">{t("admin.mfaBackupBody")}</p>
        <ul className="backup-codes admin-auth__panel">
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
      </main>
    );
  }

  if (phase.kind === "challenge") {
    return (
      <main className="admin-auth">
        <BrandMark />
        <h1>{t("admin.mfaChallengeTitle")}</h1>
        <p className="muted">{t("admin.mfaChallengeBody")}</p>
        <form onSubmit={onChallenge} className="admin-form admin-auth__panel">
          <TextField
            label={t("admin.codePlaceholder")}
            name="code"
            autoComplete="one-time-code"
            required
          />
          <Button type="submit">{t("admin.mfaSubmit")}</Button>
        </form>
        {phase.error ? <p className="error">{phase.error}</p> : null}
      </main>
    );
  }

  return (
    <main className="admin-auth">
      <BrandMark />
      <p className="eyebrow">{t("admin.title")}</p>
      <h1>{t("admin.loginTitle")}</h1>
      <p className="muted">{t("admin.loginBody")}</p>
      <div ref={widgetHost} className="tg-widget" />
      {phase.error ? <p className="error">{phase.error}</p> : null}
    </main>
  );
}
