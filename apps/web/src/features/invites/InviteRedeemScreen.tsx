import { useEffect, useRef, useState, type FormEvent } from "react";
import { t } from "@lcc/i18n";
import { BrandMark, Button, EmptyState, TextField } from "@lcc/ui";
import { redeemInvite } from "./api.js";

type Phase =
  | { kind: "form"; code: string; error?: string }
  | { kind: "loading" }
  | { kind: "success" }
  | { kind: "error"; message: string };

export function InviteRedeemScreen({
  initialCode,
  autoSubmit,
  onBack,
  onContinueApplication,
}: {
  initialCode?: string;
  autoSubmit?: boolean;
  onBack: () => void;
  onContinueApplication: () => void;
}) {
  const [phase, setPhase] = useState<Phase>(() =>
    autoSubmit && initialCode
      ? { kind: "loading" }
      : { kind: "form", code: initialCode ?? "" },
  );
  const autoDone = useRef(false);

  useEffect(() => {
    if (!autoSubmit || !initialCode || autoDone.current) return;
    autoDone.current = true;
    void submitCode(initialCode);
  }, [autoSubmit, initialCode]);

  async function submitCode(code: string) {
    const trimmed = code.trim();
    if (!trimmed) {
      setPhase({
        kind: "form",
        code: "",
        error: t("invites.errorInvalid"),
      });
      return;
    }
    setPhase({ kind: "loading" });
    const res = await redeemInvite(trimmed);
    if (!res.ok) {
      if (res.network) {
        setPhase({ kind: "error", message: t("states.offlineBody") });
        return;
      }
      setPhase({
        kind: "form",
        code: trimmed,
        error: messageForInviteCode(res.code),
      });
      return;
    }
    setPhase({ kind: "success" });
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const code = String(data.get("code") ?? "");
    void submitCode(code);
  }

  if (phase.kind === "loading") {
    return (
      <main className="shell shell--auth">
        <BrandMark />
        <p className="muted">{t("invites.loading")}</p>
      </main>
    );
  }

  if (phase.kind === "success") {
    return (
      <main className="shell shell--auth">
        <BrandMark />
        <div className="auth-panel">
          <EmptyState
            title={t("invites.successTitle")}
            body={t("invites.successBody")}
          />
        </div>
        <div className="stack">
          <Button type="button" onClick={onContinueApplication}>
            {t("invites.applicationCta")}
          </Button>
          <Button type="button" variant="secondary" onClick={onBack}>
            {t("actions.back")}
          </Button>
        </div>
      </main>
    );
  }

  if (phase.kind === "error") {
    return (
      <main className="shell shell--auth">
        <BrandMark />
        <div className="auth-panel">
          <EmptyState title={t("states.errorTitle")} body={phase.message} />
        </div>
        <div className="stack">
          <Button type="button" onClick={onBack}>
            {t("actions.back")}
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="shell shell--auth">
      <BrandMark />
      <p className="eyebrow">{t("invites.eyebrow")}</p>
      <h1>{t("invites.title")}</h1>
      <p className="muted">{t("invites.body")}</p>
      <form className="invite-form auth-panel" onSubmit={onSubmit}>
        <TextField
          label={t("invites.codeLabel")}
          name="code"
          autoComplete="off"
          defaultValue={phase.code}
          placeholder={t("invites.codePlaceholder")}
        />
        {phase.error ? <p className="invite-error">{phase.error}</p> : null}
        <div className="stack">
          <Button type="submit">{t("invites.submit")}</Button>
        </div>
      </form>
      <div className="stack">
        <Button type="button" variant="ghost" onClick={onBack}>
          {t("actions.back")}
        </Button>
      </div>
    </main>
  );
}

function messageForInviteCode(code: string | undefined): string {
  switch (code) {
    case "invite_invalid":
      return t("invites.errorInvalid");
    case "invite_expired":
      return t("invites.errorExpired");
    case "invite_revoked":
      return t("invites.errorRevoked");
    case "invite_exhausted":
      return t("invites.errorExhausted");
    case "invite_already_redeemed":
      return t("invites.errorAlready");
    case "invite_forbidden":
    case "forbidden":
      return t("invites.errorForbidden");
    case "rate_limited":
      return t("invites.errorRateLimited");
    default:
      return t("states.errorBody");
  }
}
