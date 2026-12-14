import { useEffect, useState, type FormEvent } from "react";
import { t } from "@lcc/i18n";
import type { ApplicationDetail } from "@lcc/contracts";
import { BrandMark, Button, EmptyState, TextArea, TextField } from "@lcc/ui";
import { NotificationsScreen } from "../notifications/NotificationsScreen.js";
import {
  acceptConsent,
  createApplication,
  getConsentVersions,
  getMyApplication,
  patchMyApplication,
  submitMyApplication,
  withdrawMyApplication,
} from "./api.js";

type Phase =
  | { kind: "loading" }
  | { kind: "empty" }
  | { kind: "form"; app: ApplicationDetail; error?: string }
  | { kind: "status"; app: ApplicationDetail; error?: string }
  | { kind: "error"; message: string };

function statusLabel(status: string): string {
  switch (status) {
    case "draft":
      return t("application.statusDraft");
    case "submitted":
      return t("application.statusSubmitted");
    case "needs_info":
      return t("application.statusNeedsInfo");
    case "approved":
      return t("application.statusApproved");
    case "rejected":
      return t("application.statusRejected");
    case "withdrawn":
      return t("application.statusWithdrawn");
    default:
      return status;
  }
}

function errorMessage(code?: string): string {
  switch (code) {
    case "application_invite_required":
      return t("application.errorInviteRequired");
    case "application_forbidden":
      return t("application.errorForbidden");
    case "application_incomplete":
      return t("application.errorIncomplete");
    case "consent_required":
      return t("application.errorConsent");
    default:
      return t("application.errorGeneric");
  }
}

export function ApplicationFlow({
  startWithCreate,
  onGoHome,
}: {
  startWithCreate?: boolean;
  onGoHome?: () => void;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [privacyOn, setPrivacyOn] = useState(false);
  const [membershipOn, setMembershipOn] = useState(false);
  const [versions, setVersions] = useState<Record<string, string>>({});
  const [showInbox, setShowInbox] = useState(false);

  useEffect(() => {
    void bootstrap(Boolean(startWithCreate));
  }, [startWithCreate]);

  async function bootstrap(createFirst: boolean) {
    setPhase({ kind: "loading" });
    const versionsRes = await getConsentVersions();
    if (versionsRes.ok) setVersions(versionsRes.data);

    if (createFirst) {
      const created = await createApplication();
      if (!created.ok) {
        if (created.status === 409 || created.code === "application_already_open") {
          const existing = await getMyApplication();
          if (existing.ok) {
            setPhase(phaseForApp(existing.data));
            return;
          }
        }
        setPhase({
          kind: "error",
          message: created.network
            ? t("states.offlineBody")
            : errorMessage(created.code),
        });
        return;
      }
      setPhase({ kind: "form", app: created.data });
      return;
    }

    const mine = await getMyApplication();
    if (!mine.ok) {
      if (mine.status === 404) {
        setPhase({ kind: "empty" });
        return;
      }
      setPhase({
        kind: "error",
        message: mine.network ? t("states.offlineBody") : errorMessage(mine.code),
      });
      return;
    }
    setPhase(phaseForApp(mine.data));
  }

  function phaseForApp(app: ApplicationDetail): Phase {
    if (app.status === "draft" || app.status === "needs_info") {
      return { kind: "form", app };
    }
    return { kind: "status", app };
  }

  async function onCreate() {
    setPhase({ kind: "loading" });
    const created = await createApplication();
    if (!created.ok) {
      setPhase({
        kind: "error",
        message: created.network ? t("states.offlineBody") : errorMessage(created.code),
      });
      return;
    }
    setPhase({ kind: "form", app: created.data });
  }

  async function onSave(form: HTMLFormElement, submit: boolean) {
    if (phase.kind !== "form") return;
    const data = new FormData(form);
    // Partial PATCH: omit empty fields so draft can be saved before all are filled (AC-2).
    const patch: Record<string, string | null> = {};
    const fullName = String(data.get("fullName") ?? "").trim();
    const professionalCategory = String(data.get("professionalCategory") ?? "").trim();
    const organization = String(data.get("organization") ?? "").trim();
    const about = String(data.get("about") ?? "").trim();
    const contact = String(data.get("contact") ?? "").trim();
    if (fullName) patch.fullName = fullName;
    if (professionalCategory) patch.professionalCategory = professionalCategory;
    if (organization) patch.organization = organization;
    else if (data.get("organization") !== null) patch.organization = null;
    if (about) patch.about = about;
    if (contact) patch.contact = contact;
    setPhase({ kind: "loading" });
    const patched = await patchMyApplication(patch);
    if (!patched.ok) {
      setPhase({
        kind: "form",
        app: phase.app,
        error: errorMessage(patched.code),
      });
      return;
    }
    if (!submit) {
      setPhase({ kind: "form", app: patched.data });
      return;
    }

    const privacyVer = versions.privacy_policy;
    const membershipVer = versions.membership_consent;
    if (!privacyOn || !membershipOn || !privacyVer || !membershipVer) {
      setPhase({
        kind: "form",
        app: patched.data,
        error: t("application.errorConsent"),
      });
      return;
    }
    const c1 = await acceptConsent("privacy_policy", privacyVer);
    const c2 = await acceptConsent("membership_consent", membershipVer);
    if (!c1.ok || !c2.ok) {
      setPhase({
        kind: "form",
        app: patched.data,
        error: t("application.errorConsent"),
      });
      return;
    }
    const submitted = await submitMyApplication();
    if (!submitted.ok) {
      setPhase({
        kind: "form",
        app: patched.data,
        error: errorMessage(submitted.code),
      });
      return;
    }
    setPhase({ kind: "status", app: submitted.data });
  }

  async function onWithdraw() {
    if (phase.kind !== "status" && phase.kind !== "form") return;
    setPhase({ kind: "loading" });
    const res = await withdrawMyApplication();
    if (!res.ok) {
      setPhase({
        kind: "error",
        message: errorMessage(res.code),
      });
      return;
    }
    setPhase({ kind: "status", app: res.data });
  }

  if (showInbox) {
    return (
      <NotificationsScreen
        onBack={() => setShowInbox(false)}
        onNavigate={() => setShowInbox(false)}
      />
    );
  }

  if (phase.kind === "loading") {
    return (
      <main className="shell shell--auth">
        <BrandMark />
        <p className="muted">{t("application.loading")}</p>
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
          <Button type="button" onClick={() => void bootstrap(false)}>
            {t("actions.back")}
          </Button>
        </div>
      </main>
    );
  }

  if (phase.kind === "empty") {
    return (
      <main className="shell shell--auth">
        <BrandMark />
        <p className="eyebrow">{t("application.eyebrow")}</p>
        <h1>{t("application.formTitle")}</h1>
        <p className="muted">{t("application.formBody")}</p>
        <div className="auth-panel">
          <div className="stack">
            <Button type="button" onClick={() => void onCreate()}>
              {t("application.create")}
            </Button>
          </div>
        </div>
      </main>
    );
  }

  if (phase.kind === "status") {
    const app = phase.app;
    const waiting = app.status === "submitted" && app.messages.length === 0;
    return (
      <main className="shell shell--auth">
        <BrandMark />
        <div className="auth-toolbar">
          <p className="eyebrow">{t("application.eyebrow")}</p>
          <button type="button" className="icon-btn" onClick={() => setShowInbox(true)}>
            {t("inbox.title")}
          </button>
        </div>
        <h1>{t("application.statusTitle")}</h1>
        <div className="auth-panel application-status">
          <p
            className={`application-status__badge application-status__badge--${app.status}`}
          >
            {statusLabel(app.status)}
          </p>
          {app.decisionReason ? (
            <p>
              {t("application.decisionReason")}: {app.decisionReason}
            </p>
          ) : null}
          {app.status === "approved" ? (
            <p className="muted">{t("application.approvedHint")}</p>
          ) : null}
          {waiting ? (
            <EmptyState
              title={t("application.waitingTitle")}
              body={t("application.waitingBody")}
            />
          ) : null}
        </div>
        <section
          className="application-messages"
          aria-label={t("application.messagesTitle")}
        >
          <p className="eyebrow">{t("application.messagesTitle")}</p>
          {app.messages.length === 0 && !waiting ? (
            <p className="muted">{t("application.messagesEmpty")}</p>
          ) : null}
          {app.messages.length > 0 ? (
            <ul className="application-messages__list">
              {app.messages.map((m) => (
                <li key={m.id} className="application-messages__item">
                  <p>{m.body}</p>
                  <p className="muted application-messages__time">{m.createdAt}</p>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
        <div className="stack">
          {app.status === "approved" && onGoHome ? (
            <Button type="button" onClick={onGoHome}>
              {t("application.goHome")}
            </Button>
          ) : null}
          {app.status === "rejected" ? (
            <p className="muted">{t("application.rejectedHint")}</p>
          ) : null}
          {app.status === "withdrawn" ? (
            <p className="muted">{t("application.withdrawnHint")}</p>
          ) : null}
          {app.status === "needs_info" || app.status === "draft" ? (
            <Button type="button" onClick={() => setPhase({ kind: "form", app })}>
              {t("application.openForm")}
            </Button>
          ) : null}
          {app.status === "draft" ||
          app.status === "submitted" ||
          app.status === "needs_info" ? (
            <Button type="button" variant="secondary" onClick={() => void onWithdraw()}>
              {t("application.withdraw")}
            </Button>
          ) : null}
        </div>
      </main>
    );
  }

  const data =
    phase.app.candidateData && typeof phase.app.candidateData === "object"
      ? (phase.app.candidateData as Record<string, string>)
      : {};

  return (
    <main className="shell shell--auth">
      <BrandMark />
      <p className="eyebrow">{t("application.eyebrow")}</p>
      <h1>{t("application.formTitle")}</h1>
      <p className="muted">{t("application.formBody")}</p>
      {phase.app.status === "needs_info" ? (
        <div className="auth-panel">
          <p className="application-status__badge application-status__badge--needs_info">
            {statusLabel("needs_info")}
          </p>
          {phase.app.messages.length > 0 ? (
            <p>{phase.app.messages[phase.app.messages.length - 1]?.body}</p>
          ) : null}
        </div>
      ) : null}
      <form
        className="invite-form auth-panel"
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          void onSave(e.currentTarget, true);
        }}
      >
        <TextField
          label={t("application.fullName")}
          name="fullName"
          defaultValue={data.fullName ?? ""}
          required
        />
        <TextField
          label={t("application.professionalCategory")}
          name="professionalCategory"
          defaultValue={data.professionalCategory ?? ""}
          hint={t("application.professionHint")}
          required
        />
        <TextField
          label={`${t("application.organization")} (${t("application.organizationOptional")})`}
          name="organization"
          defaultValue={data.organization ?? ""}
        />
        <TextArea
          label={t("application.about")}
          name="about"
          rows={4}
          defaultValue={data.about ?? ""}
          required
        />
        <TextField
          label={t("application.contact")}
          name="contact"
          defaultValue={data.contact ?? ""}
          required
        />
        <label className="consent-row">
          <input
            type="checkbox"
            checked={privacyOn}
            onChange={(e) => setPrivacyOn(e.target.checked)}
          />
          <span>
            {t("application.consentPrivacy")}
            {versions.privacy_policy ? ` (v${versions.privacy_policy})` : ""}
          </span>
        </label>
        <label className="consent-row">
          <input
            type="checkbox"
            checked={membershipOn}
            onChange={(e) => setMembershipOn(e.target.checked)}
          />
          <span>
            {t("application.consentMembership")}
            {versions.membership_consent ? ` (v${versions.membership_consent})` : ""}
          </span>
        </label>
        {phase.error ? <p className="invite-error">{phase.error}</p> : null}
        <Button type="submit">{t("application.submit")}</Button>
        <Button
          type="button"
          variant="secondary"
          onClick={(e) => {
            const form = e.currentTarget.form;
            if (form) void onSave(form, false);
          }}
        >
          {t("application.saveDraft")}
        </Button>
      </form>
      <Button
        type="button"
        variant="ghost"
        onClick={() => setPhase({ kind: "status", app: phase.app })}
      >
        {t("application.openStatus")}
      </Button>
    </main>
  );
}
