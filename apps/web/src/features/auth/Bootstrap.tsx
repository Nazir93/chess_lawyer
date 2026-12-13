import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "@lcc/i18n";
import type { ThemeMode } from "@lcc/ui";
import { BrandMark, Button, EmptyState, navigateWithTransition } from "@lcc/ui";
import {
  authHandoff,
  authMiniApp,
  authTelegramLogin,
  fetchMe,
  logoutSession,
} from "./api.js";
import { InstallPrompt } from "./InstallPrompt.js";
import { ApplicationFlow } from "../application/ApplicationFlow.js";
import { HomeScreen } from "../home/HomeScreen.js";
import { InviteRedeemScreen } from "../invites/InviteRedeemScreen.js";
import {
  claimInviteAutoSubmit,
  resolveIncomingInviteCode,
  stripInviteQueryFromUrl,
} from "../invites/parse.js";
import {
  getInitData,
  getStartParamForRouting,
  notifyTelegramReady,
} from "../../platform/telegram/init-data.js";
import { isTelegramMiniApp, waitForInitData } from "../../platform/telegram/theme.js";
import {
  isInstallDismissed,
  isLikelyTelegramInAppBrowser,
  mountTelegramLoginWidget,
} from "../../platform/pwa/telegram-login.js";

type HomeScreen =
  | { kind: "visitor" }
  | { kind: "restricted" }
  | { kind: "candidate" }
  | { kind: "application"; startWithCreate?: boolean }
  | { kind: "member"; userId: string };

type InviteScreen = {
  kind: "invite";
  code?: string;
  autoSubmit?: boolean;
  back: HomeScreen;
};

type Screen =
  | { kind: "splash" }
  | HomeScreen
  | { kind: "openTelegram" }
  | { kind: "pwaLogin" }
  | {
      kind: "install";
      next: HomeScreen | InviteScreen | { kind: "error"; message: string };
    }
  | InviteScreen
  | { kind: "offline" }
  | { kind: "suspended" }
  | { kind: "error"; message: string };

export function AuthBootstrap({
  theme,
  setTheme,
}: {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
}) {
  const [screen, setScreen] = useState<Screen>({ kind: "splash" });
  const show = useCallback((next: Screen) => {
    navigateWithTransition(() => setScreen(next), "fade");
  }, []);
  const loginHost = useRef<HTMLDivElement | null>(null);
  const pendingInvite = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      notifyTelegramReady();
      const fromQuery = resolveIncomingInviteCode({
        search: window.location.search,
      });
      const fromInit = resolveIncomingInviteCode({
        startParam: getStartParamForRouting(),
      });
      pendingInvite.current = fromInit ?? fromQuery;
      if (fromQuery) stripInviteQueryFromUrl();

      if (!navigator.onLine) {
        if (!cancelled) show({ kind: "offline" });
        return;
      }

      const handoff = new URLSearchParams(window.location.search).get("handoff");
      if (handoff) {
        const auth = await authHandoff(handoff);
        if (cancelled) return;
        const url = new URL(window.location.href);
        url.searchParams.delete("handoff");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
        if (!auth.ok) {
          show(authFailureScreen(auth));
          return;
        }
        document.getElementById("lcc-build-banner")?.remove();
        show(afterAuth(auth.data.base, auth.data.userId, pendingInvite.current));
        return;
      }

      const me = await fetchMe();
      if (cancelled) return;
      if (me.ok) {
        show(afterAuth(me.data.base, me.data.userId, pendingInvite.current));
        return;
      }
      if ("network" in me && me.network) {
        show({ kind: "offline" });
        return;
      }

      const telegramUa = /Telegram/i.test(navigator.userAgent || "");
      const inTelegramShell =
        isTelegramMiniApp() || isLikelyTelegramInAppBrowser() || telegramUa;
      if (inTelegramShell) {
        const initData = getInitData() || (await waitForInitData(4000));
        if (cancelled) return;
        if (!initData) {
          // Never fall through to PWA Login Widget inside Telegram WebView:
          // on sslip the widget is useless and looks like a broken app.
          show({ kind: "openTelegram" });
          return;
        }
        const auth = await authMiniApp(initData);
        if (cancelled) return;
        if (!auth.ok) {
          show(authFailureScreen(auth));
          return;
        }
        const banner = document.getElementById("lcc-build-banner");
        if (banner) banner.remove();
        const fromStart =
          resolveIncomingInviteCode({ startParam: auth.data.startParam }) ??
          pendingInvite.current;
        pendingInvite.current = fromStart;
        show(afterAuth(auth.data.base, auth.data.userId, fromStart));
        return;
      }

      show({ kind: "pwaLogin" });
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (screen.kind !== "pwaLogin" || !loginHost.current) return;
    return mountTelegramLoginWidget(loginHost.current, (user) => {
      void (async () => {
        const auth = await authTelegramLogin(user);
        if (!auth.ok) {
          show(authFailureScreen(auth));
          return;
        }
        show(afterAuth(auth.data.base, auth.data.userId, pendingInvite.current));
      })();
    });
  }, [screen.kind]);

  if (screen.kind === "splash") {
    return (
      <main className="shell shell--auth lcc-splash-mark">
        <BrandMark />
        <p>{t("auth.splashLoading")}</p>
      </main>
    );
  }

  if (screen.kind === "offline") {
    return (
      <main className="shell shell--auth">
        <EmptyState title={t("states.offlineTitle")} body={t("states.offlineBody")} />
      </main>
    );
  }

  if (screen.kind === "openTelegram") {
    return (
      <main className="shell shell--auth">
        <EmptyState
          title="Нет данных Telegram (initData)"
          body="Закройте окно, напишите боту /start и нажмите «Войти по ссылке». Кнопка «Открыть Mini App» на sslip часто не передаёт подпись."
        />
        <StagingTelegramProbe />
      </main>
    );
  }

  if (screen.kind === "pwaLogin") {
    return (
      <main className="shell shell--auth">
        <BrandMark />
        <h1>{t("auth.pwaLoginTitle")}</h1>
        <p>{t("auth.pwaLoginBody")}</p>
        <div ref={loginHost} />
        <StagingTelegramProbe />
      </main>
    );
  }

  if (screen.kind === "install") {
    return <InstallPrompt onDone={() => show(screen.next)} />;
  }

  if (screen.kind === "invite") {
    return (
      <InviteRedeemScreen
        initialCode={screen.code}
        autoSubmit={screen.autoSubmit}
        onBack={() => show(screen.back)}
        onContinueApplication={() =>
          show({ kind: "application", startWithCreate: true })
        }
      />
    );
  }

  if (screen.kind === "application") {
    return (
      <ApplicationFlow
        startWithCreate={screen.startWithCreate}
        onGoHome={() => window.location.reload()}
      />
    );
  }

  if (screen.kind === "suspended") {
    return (
      <main className="shell shell--auth">
        <EmptyState
          title={t("states.suspendedTitle")}
          body={t("auth.errorAccountBlocked")}
        />
      </main>
    );
  }

  if (screen.kind === "error") {
    return (
      <main className="shell shell--auth">
        <EmptyState title={t("states.errorTitle")} body={screen.message} />
        <Button type="button" onClick={() => window.location.reload()}>
          {t("actions.retry")}
        </Button>
        <StagingTelegramProbe />
      </main>
    );
  }

  if (screen.kind === "visitor") {
    return (
      <main className="shell shell--auth">
        <BrandMark />
        <h1>{t("auth.welcomeTitle")}</h1>
        <p>{t("auth.welcomeBody")}</p>
        <Button
          type="button"
          onClick={() =>
            show({
              kind: "invite",
              back: { kind: "visitor" },
            })
          }
        >
          {t("auth.inviteCta")}
        </Button>
        <Button
          type="button"
          onClick={() => {
            void logoutSession().then(() => window.location.reload());
          }}
        >
          {t("actions.signOut")}
        </Button>
      </main>
    );
  }

  if (screen.kind === "restricted") {
    return (
      <main className="shell shell--auth">
        <BrandMark />
        <h1>{t("auth.restrictedTitle")}</h1>
        <p>{t("auth.restrictedBody")}</p>
      </main>
    );
  }

  if (screen.kind === "candidate") {
    return <ApplicationFlow onGoHome={() => window.location.reload()} />;
  }

  if (screen.kind === "member") {
    return <HomeScreen selfUserId={screen.userId} theme={theme} setTheme={setTheme} />;
  }

  return <HomeScreen theme={theme} setTheme={setTheme} />;
}

function afterAuth(
  base: string,
  userId: string | null,
  inviteCode: string | null,
): Screen {
  const next = screenFromBase(base, userId);
  if (next.kind === "visitor" && inviteCode) {
    const inviteScreen: InviteScreen = {
      kind: "invite",
      code: inviteCode,
      autoSubmit: claimInviteAutoSubmit(inviteCode),
      back: next,
    };
    if (!isTelegramMiniApp() && !isInstallDismissed()) {
      return { kind: "install", next: inviteScreen };
    }
    return inviteScreen;
  }
  if (
    (next.kind === "visitor" ||
      next.kind === "restricted" ||
      next.kind === "candidate" ||
      next.kind === "application" ||
      next.kind === "member") &&
    !isTelegramMiniApp() &&
    !isInstallDismissed()
  ) {
    return { kind: "install", next };
  }
  return next;
}

function authFailureScreen(auth: {
  network?: boolean;
  code?: string;
  status?: number;
  message?: string;
}): Screen {
  if (auth.network) return { kind: "offline" };
  if (auth.code === "account_blocked") return { kind: "suspended" };
  const base = messageForAuthCode(auth.code);
  const detail =
    typeof window !== "undefined" && window.location.hostname.includes("sslip.io")
      ? ` [${auth.code ?? "no_code"}/${auth.status ?? "?"}]`
      : "";
  return { kind: "error", message: `${base}${detail}` };
}

function screenFromBase(
  base: string,
  userId: string | null,
): HomeScreen | { kind: "error"; message: string } | { kind: "suspended" } {
  switch (base) {
    case "member":
      return { kind: "member", userId: userId ?? "" };
    case "candidate":
      return { kind: "candidate" };
    case "restricted_visitor":
      return { kind: "restricted" };
    case "blocked":
      return { kind: "suspended" };
    case "visitor":
      return { kind: "visitor" };
    default:
      return { kind: "error", message: t("states.errorBody") };
  }
}

function messageForAuthCode(code: string | undefined): string {
  switch (code) {
    case "initdata_invalid":
      return t("auth.errorInitdataInvalid");
    case "login_invalid":
      return t("auth.errorLoginInvalid");
    case "initdata_stale":
      return t("auth.errorInitdataStale");
    case "login_stale":
      return t("auth.errorLoginStale");
    case "initdata_replay":
      return t("auth.errorInitdataReplay");
    case "login_replay":
      return t("auth.errorLoginReplay");
    case "handoff_invalid":
      return t("auth.errorHandoffInvalid");
    case "handoff_stale":
      return t("auth.errorHandoffStale");
    case "account_blocked":
      return t("auth.errorAccountBlocked");
    case "auth_unavailable":
      return t("auth.errorAuthUnavailable");
    case "rate_limited":
      return t("auth.errorRateLimited");
    default:
      return t("states.errorBody");
  }
}

/** Staging-only probe so phone screenshots show why Mini App auth did not start. */
function StagingTelegramProbe() {
  if (typeof window === "undefined" || !window.location.hostname.includes("sslip.io")) {
    return null;
  }
  const tg = (
    window as unknown as {
      Telegram?: { WebApp?: { initData?: string; platform?: string } };
    }
  ).Telegram?.WebApp;
  const lines = [
    `mini=${isTelegramMiniApp() ? "1" : "0"}`,
    `init=${getInitData().length}`,
    `sdk=${tg?.initData?.length ?? 0}`,
    `plat=${tg?.platform ?? "-"}`,
    `hash=${window.location.hash ? "1" : "0"}`,
    `path=${window.location.pathname}`,
  ];
  return (
    <p
      style={{
        marginTop: "1.5rem",
        fontSize: "12px",
        opacity: 0.7,
        wordBreak: "break-all",
      }}
    >
      {lines.join(" · ")}
    </p>
  );
}
