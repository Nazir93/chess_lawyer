import { useEffect, useRef, useState } from "react";
import { t } from "@lcc/i18n";
import type { ThemeMode } from "@lcc/ui";
import { BrandMark, Button, EmptyState } from "@lcc/ui";
import { authMiniApp, authTelegramLogin, fetchMe, logoutSession } from "./api.js";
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
import { isTelegramMiniApp } from "../../platform/telegram/theme.js";
import {
  isInstallDismissed,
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
        if (!cancelled) setScreen({ kind: "offline" });
        return;
      }

      const me = await fetchMe();
      if (cancelled) return;
      if (me.ok) {
        setScreen(afterAuth(me.data.base, me.data.userId, pendingInvite.current));
        return;
      }
      if ("network" in me && me.network) {
        setScreen({ kind: "offline" });
        return;
      }

      if (isTelegramMiniApp()) {
        const initData = getInitData();
        if (!initData) {
          setScreen({ kind: "openTelegram" });
          return;
        }
        const auth = await authMiniApp(initData);
        if (cancelled) return;
        if (!auth.ok) {
          setScreen(authFailureScreen(auth));
          return;
        }
        const fromStart =
          resolveIncomingInviteCode({ startParam: auth.data.startParam }) ??
          pendingInvite.current;
        pendingInvite.current = fromStart;
        setScreen(afterAuth(auth.data.base, auth.data.userId, fromStart));
        return;
      }

      setScreen({ kind: "pwaLogin" });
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
          setScreen(authFailureScreen(auth));
          return;
        }
        setScreen(afterAuth(auth.data.base, auth.data.userId, pendingInvite.current));
      })();
    });
  }, [screen.kind]);

  if (screen.kind === "splash") {
    return (
      <main className="shell">
        <BrandMark />
        <p>{t("auth.splashLoading")}</p>
      </main>
    );
  }

  if (screen.kind === "offline") {
    return (
      <main className="shell">
        <EmptyState title={t("states.offlineTitle")} body={t("states.offlineBody")} />
      </main>
    );
  }

  if (screen.kind === "openTelegram") {
    return (
      <main className="shell">
        <EmptyState
          title={t("auth.openInTelegram")}
          body={t("auth.openInTelegramBody")}
        />
      </main>
    );
  }

  if (screen.kind === "pwaLogin") {
    return (
      <main className="shell">
        <BrandMark />
        <h1>{t("auth.pwaLoginTitle")}</h1>
        <p>{t("auth.pwaLoginBody")}</p>
        <div ref={loginHost} />
      </main>
    );
  }

  if (screen.kind === "install") {
    return <InstallPrompt onDone={() => setScreen(screen.next)} />;
  }

  if (screen.kind === "invite") {
    return (
      <InviteRedeemScreen
        initialCode={screen.code}
        autoSubmit={screen.autoSubmit}
        onBack={() => setScreen(screen.back)}
        onContinueApplication={() =>
          setScreen({ kind: "application", startWithCreate: true })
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
      <main className="shell">
        <EmptyState
          title={t("states.suspendedTitle")}
          body={t("auth.errorAccountBlocked")}
        />
      </main>
    );
  }

  if (screen.kind === "error") {
    return (
      <main className="shell">
        <EmptyState title={t("states.errorTitle")} body={screen.message} />
        <Button type="button" onClick={() => window.location.reload()}>
          {t("actions.retry")}
        </Button>
      </main>
    );
  }

  if (screen.kind === "visitor") {
    return (
      <main className="shell">
        <BrandMark />
        <h1>{t("auth.welcomeTitle")}</h1>
        <p>{t("auth.welcomeBody")}</p>
        <Button
          type="button"
          onClick={() =>
            setScreen({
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
      <main className="shell">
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

function authFailureScreen(auth: { network?: boolean; code?: string }): Screen {
  if (auth.network) return { kind: "offline" };
  if (auth.code === "account_blocked") return { kind: "suspended" };
  return { kind: "error", message: messageForAuthCode(auth.code) };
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
