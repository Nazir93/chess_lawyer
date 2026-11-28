import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import { Button, EmptyState } from "@lcc/ui";
import {
  dismissInstallPrompt,
  isLikelyTelegramInAppBrowser,
  isStandalonePwa,
} from "../../platform/pwa/telegram-login.js";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
};

type Props = {
  onDone: () => void;
};

export function InstallPrompt({ onDone }: Props) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const inTelegramBrowser = isLikelyTelegramInAppBrowser();
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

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
    } catch {
      /* ignore */
    }
  }

  function skip() {
    dismissInstallPrompt();
    onDone();
  }

  async function install() {
    if (deferred) {
      await deferred.prompt();
      dismissInstallPrompt();
      onDone();
      return;
    }
  }

  return (
    <main className="shell">
      <EmptyState title={t("auth.installTitle")} body={t("auth.installBody")} />
      {inTelegramBrowser ? <p>{t("auth.installTelegramBrowserHint")}</p> : null}
      {ios ? (
        <ol>
          <li>{t("auth.installIosStep1")}</li>
          <li>{t("auth.installIosStep2")}</li>
          <li>{t("auth.installIosStep3")}</li>
        </ol>
      ) : null}
      <div className="stack">
        {deferred ? (
          <Button type="button" onClick={() => void install()}>
            {t("auth.installCta")}
          </Button>
        ) : null}
        <Button type="button" onClick={() => void copyUrl()}>
          {t("auth.copyUrl")}
        </Button>
        <Button type="button" onClick={skip}>
          {t("auth.installSkip")}
        </Button>
      </div>
    </main>
  );
}
