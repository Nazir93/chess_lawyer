import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import { BrandMark, Button } from "@lcc/ui";
import {
  dismissInstallPrompt,
  isLikelyTelegramInAppBrowser,
  isStandalonePwa,
} from "../../platform/pwa/telegram-login.js";
import { installPrimaryAction, showOpenInBrowser } from "./install-cta.js";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
};

type Props = {
  onDone: () => void;
  /** When false, «Позже» only closes this screen (S15/S16) and does not dismiss P02 forever. */
  rememberSkip?: boolean;
};

export function InstallPrompt({ onDone, rememberSkip = true }: Props) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const inTelegramBrowser = isLikelyTelegramInAppBrowser();
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(navigator.userAgent);

  useEffect(() => {
    if (isStandalonePwa()) {
      onDone();
      return;
    }
    const onBip = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, [onDone]);

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyError(false);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  }

  function openInBrowser() {
    window.open(window.location.href, "_blank", "noopener,noreferrer");
  }

  function skip() {
    if (rememberSkip) dismissInstallPrompt();
    onDone();
  }

  async function install() {
    if (deferred) {
      await deferred.prompt();
      dismissInstallPrompt();
      onDone();
    }
  }

  const iosSteps = [
    t("auth.installIosStep1"),
    t("auth.installIosStep2"),
    t("auth.installIosStep3"),
    t("auth.installIosStep4"),
    t("auth.installIosStep5"),
  ];

  const androidSteps = [
    t("auth.installAndroidStep1"),
    t("auth.installAndroidStep2"),
    t("auth.installAndroidStep3"),
  ];

  const guideLabel = ios
    ? t("auth.installOnIos")
    : android
      ? t("auth.installOnAndroid")
      : t("auth.installOnBrowser");

  const steps = ios ? iosSteps : androidSteps;
  const preferOpenBrowser = ios;
  const primary = installPrimaryAction({
    hasDeferredPrompt: Boolean(deferred),
    inTelegramBrowser,
    preferOpenBrowser,
  });
  const openBrowserVisible = showOpenInBrowser({
    hasDeferredPrompt: Boolean(deferred),
    inTelegramBrowser,
    preferOpenBrowser,
  });

  return (
    <main className="shell shell--auth">
      <BrandMark />
      <h1>{t("auth.installTitle")}</h1>
      <p className="eyebrow">{t("auth.installBenefits")}</p>
      <div className="auth-panel">
        <p>{t("auth.installBody")}</p>
      </div>
      <section className="install-guide" aria-label={t("auth.installGuideLabel")}>
        <p className="eyebrow">{guideLabel}</p>
        <ol className="install-steps">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      <div className="stack">
        {deferred ? (
          <Button
            type="button"
            variant={primary === "install" ? "primary" : "secondary"}
            onClick={() => void install()}
          >
            {t("auth.installCta")}
          </Button>
        ) : null}
        {openBrowserVisible ? (
          <Button
            type="button"
            variant={primary === "open_browser" ? "primary" : "secondary"}
            onClick={openInBrowser}
          >
            {t("auth.openInBrowser")}
          </Button>
        ) : null}
        <Button
          type="button"
          variant={primary === "copy_url" ? "primary" : "secondary"}
          onClick={() => void copyUrl()}
        >
          {copied ? t("auth.copyUrlDone") : t("auth.copyUrl")}
        </Button>
        {copyError ? <p className="invite-error">{t("auth.copyUrlFailed")}</p> : null}
        <p className="muted install-hint">{t("auth.installTelegramBrowserHint")}</p>
        <Button type="button" variant="ghost" onClick={skip}>
          {t("auth.installSkip")}
        </Button>
      </div>
    </main>
  );
}
