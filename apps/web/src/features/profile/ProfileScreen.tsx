import { useEffect, useRef, useState } from "react";
import { t } from "@lcc/i18n";
import type {
  MemberGameHistoryItem,
  MemberTournamentHistoryItem,
  MyProfile,
} from "@lcc/contracts";
import type { ThemeMode } from "@lcc/ui";
import {
  AppHeader,
  Avatar,
  Button,
  EmptyState,
  MetricTiles,
  PhotoUpload,
  SettingsRow,
  SettingsSwitchRow,
  TabBar,
} from "@lcc/ui";
import { InstallPrompt } from "../auth/InstallPrompt.js";
import { CatalogScreen } from "../catalog/CatalogScreen.js";
import { getCatalogMember } from "../catalog/api.js";
import { CheckinScannerScreen, MembershipCardScreen } from "../card/index.js";
import { MemberRatingBlock } from "../rating/MemberRatingBlock.js";
import { logoutSession } from "../auth/api.js";
import {
  enableWebPush,
  isPwaStandalone,
  isPushSupported,
} from "../../platform/pwa/push.js";
import {
  deleteAvatar,
  fetchMyProfile,
  fileUrl,
  patchMyProfile,
  patchMySettings,
  requestErasure,
  uploadAvatar,
} from "./api.js";
import { normalizedLanguage } from "./language.js";
import { shouldShowPwaBanner } from "./pwa-banner.js";

type Mode = "home" | "edit" | "notifications" | "privacy" | "language" | "install";

function languageLabel(code: "ru" | "en"): string {
  return code === "en" ? t("profile.languageEn") : t("profile.languageRu");
}

export function ProfileScreen({
  theme,
  setTheme,
  onHome,
  onEvents,
  onRating,
  onMyEvents,
  selfUserId = null,
}: {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  onHome: () => void;
  onEvents: () => void;
  onRating: () => void;
  onMyEvents?: () => void;
  selfUserId?: string | null;
}) {
  const [mode, setMode] = useState<Mode>("home");
  const [showCatalog, setShowCatalog] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [showCheckin, setShowCheckin] = useState(false);
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [tournamentHistory, setTournamentHistory] = useState<
    MemberTournamentHistoryItem[]
  >([]);
  const [games, setGames] = useState<MemberGameHistoryItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pushDeviceOn, setPushDeviceOn] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState("");
  const [about, setAbout] = useState("");
  const [profession, setProfession] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [externalRating, setExternalRating] = useState("");
  const [externalRatingUrl, setExternalRatingUrl] = useState("");

  async function load() {
    setError(null);
    const res = await fetchMyProfile();
    if (!res.ok) {
      setError(res.network ? t("states.offlineBody") : t("profile.loadError"));
      return;
    }
    setProfile(res.data);
    setDisplayName(res.data.displayName);
    setAbout(res.data.about ?? "");
    setProfession(res.data.profession ?? "");
    setSpecialization(res.data.specialization ?? "");
    setExternalRating(res.data.externalRating ?? "");
    setExternalRatingUrl(res.data.externalRatingUrl ?? "");
    if (selfUserId) {
      const catalog = await getCatalogMember(selfUserId);
      if (catalog.ok) {
        setTournamentHistory(catalog.data.tournamentHistory);
        setGames(catalog.data.games);
      }
    }
    if (isPushSupported()) {
      void navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => setPushDeviceOn(Boolean(sub)))
        .catch(() => setPushDeviceOn(false));
    }
  }

  useEffect(() => {
    void load();
  }, [selfUserId]);

  async function onSaveProfile() {
    setSaving(true);
    const res = await patchMyProfile({
      displayName,
      about: about.trim() || null,
      profession: profession.trim() || null,
      specialization: specialization.trim() || null,
      externalRating: externalRating.trim() || null,
      externalRatingUrl: externalRatingUrl.trim() || null,
    });
    setSaving(false);
    if (!res.ok) {
      setToast(t("profile.saveError"));
      return;
    }
    setProfile(res.data);
    setToast(t("profile.saved"));
    setMode("home");
  }

  async function onToggleVisibility(
    key: keyof MyProfile["visibilityFlags"],
    value: boolean,
  ) {
    const res = await patchMySettings({
      visibilityFlags: { [key]: value },
    });
    if (!res.ok) {
      setToast(t("profile.saveError"));
      return;
    }
    setProfile(res.data);
  }

  async function onToggleReminders(value: boolean) {
    const res = await patchMySettings({
      notificationPrefs: { eventReminders: value },
    });
    if (!res.ok) {
      setToast(t("profile.saveError"));
      return;
    }
    setProfile(res.data);
  }

  async function onToggleWebPushPref(value: boolean) {
    const res = await patchMySettings({
      notificationPrefs: { webPush: value },
    });
    if (!res.ok) {
      setToast(t("profile.saveError"));
      return;
    }
    setProfile(res.data);
  }

  async function onEnableDevicePush() {
    const res = await enableWebPush();
    if (res.ok) {
      setPushDeviceOn(true);
      setToast(t("inbox.pushBannerDone"));
      return;
    }
    if (res.reason === "denied") {
      setToast(t("notificationPrefs.webPushDenied"));
      return;
    }
    if (res.reason === "not_standalone") {
      setToast(t("notificationPrefs.webPushNeedInstall"));
      return;
    }
    setToast(t("notificationPrefs.webPushError"));
  }

  async function onDismissPwa() {
    const res = await patchMySettings({ pwaBannerDismissed: true });
    if (!res.ok) {
      setToast(t("profile.saveError"));
      return;
    }
    setProfile(res.data);
  }

  async function onSaveLanguage(next: "ru" | "en") {
    if (!profile || saving) return;
    if (normalizedLanguage(profile.language) === next) return;
    setSaving(true);
    const res = await patchMySettings({ language: next });
    setSaving(false);
    if (!res.ok) {
      setToast(t("profile.saveError"));
      return;
    }
    setProfile(res.data);
    setToast(t("profile.saved"));
  }

  async function onPickAvatar(file: File | null) {
    if (!file) return;
    const mime = file.type;
    if (mime !== "image/jpeg" && mime !== "image/png" && mime !== "image/webp") {
      setToast(t("profile.avatarTypeError"));
      return;
    }
    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      setToast(t("profile.avatarTooLarge"));
      return;
    }
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]!);
    }
    const contentBase64 = btoa(binary);
    const res = await uploadAvatar({ mime, contentBase64 });
    if (!res.ok) {
      setToast(
        res.status === 413 ? t("profile.avatarTooLarge") : t("profile.avatarError"),
      );
      return;
    }
    setProfile(res.data);
    setToast(t("profile.avatarSaved"));
  }

  async function onRemoveAvatar() {
    const res = await deleteAvatar();
    if (!res.ok) {
      setToast(t("profile.avatarError"));
      return;
    }
    setProfile(res.data);
  }

  async function onErasure() {
    if (!window.confirm(t("profile.erasureConfirm"))) return;
    const res = await requestErasure();
    if (!res.ok) {
      setToast(t("profile.erasureError"));
      return;
    }
    void load();
    setToast(t("profile.erasureRequested"));
  }

  if (showCatalog) {
    return <CatalogScreen onBack={() => setShowCatalog(false)} />;
  }
  if (showCard) {
    return <MembershipCardScreen onBack={() => setShowCard(false)} />;
  }
  if (showCheckin) {
    return <CheckinScannerScreen onBack={() => setShowCheckin(false)} />;
  }

  if (error && !profile) {
    return (
      <div className="app-shell">
        <EmptyState title={t("states.errorTitle")} body={error} />
        <Button type="button" onClick={() => void load()}>
          {t("actions.retry")}
        </Button>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="app-shell">
        <p className="muted">{t("a11y.loading")}</p>
      </div>
    );
  }

  const avatarSrc = fileUrl(profile.avatarUrl) ?? undefined;
  const ratingValue = profile.rating.provisional
    ? t("clubRating.provisionalValue", { rating: profile.rating.rating })
    : String(profile.rating.rating);

  const onTabChange = (id: string) => {
    if (id === "profile") {
      setMode("home");
      setShowCatalog(false);
      setShowCard(false);
      setShowCheckin(false);
      return;
    }
    if (id === "home") onHome();
    else if (id === "events") onEvents();
    else if (id === "rating") onRating();
  };

  if (mode === "edit") {
    return (
      <div className="app-shell">
        <AppHeader title={t("profile.editTitle")} onBack={() => setMode("home")} />
        {toast ? <p className="muted">{toast}</p> : null}
        <section className="home-card profile-edit">
          <p className="home-section-label">{t("profile.photo")}</p>
          <div className="profile-edit__photo">
            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void onPickAvatar(e.target.files?.[0] ?? null)}
            />
            <PhotoUpload
              previewUrl={avatarSrc}
              onPick={() => fileInputRef.current?.click()}
              onRemove={avatarSrc ? () => void onRemoveAvatar() : undefined}
            />
          </div>
          <label className="profile-field">
            {t("profile.displayName")}
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={120}
            />
          </label>
          <label className="profile-field">
            {t("profile.about")}
            <textarea
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              maxLength={2000}
              rows={3}
            />
          </label>
          <label className="profile-field">
            {t("profile.profession")}
            <input
              value={profession}
              onChange={(e) => setProfession(e.target.value)}
              maxLength={120}
            />
            <span className="muted">{t("profile.professionHint")}</span>
          </label>
          <label className="profile-field">
            {t("profile.specialization")}
            <input
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              maxLength={120}
            />
            <span className="muted">{t("profile.specializationHint")}</span>
          </label>
          <label className="profile-field">
            {t("profile.externalRating")}
            <input
              value={externalRating}
              onChange={(e) => setExternalRating(e.target.value)}
              maxLength={120}
            />
          </label>
          <label className="profile-field">
            {t("profile.externalRatingUrl")}
            <input
              value={externalRatingUrl}
              onChange={(e) => setExternalRatingUrl(e.target.value)}
              maxLength={500}
              placeholder="https://"
            />
          </label>
          <Button type="button" disabled={saving} onClick={() => void onSaveProfile()}>
            {t("profile.save")}
          </Button>
        </section>
        <TabBar active="profile" onChange={onTabChange} />
      </div>
    );
  }

  if (mode === "language") {
    const current = normalizedLanguage(profile.language);
    return (
      <div className="app-shell">
        <AppHeader title={t("profile.languageTitle")} onBack={() => setMode("home")} />
        {toast ? <p className="muted">{toast}</p> : null}
        <section className="home-card">
          <p className="muted">{t("profile.languageHint")}</p>
          <SettingsRow
            label={t("profile.languageRu")}
            onClick={() => void onSaveLanguage("ru")}
          />
          <SettingsRow
            label={t("profile.languageEn")}
            onClick={() => void onSaveLanguage("en")}
          />
          <p className="muted">
            {t("profile.languageCurrent", { label: languageLabel(current) })}
          </p>
        </section>
        <TabBar active="profile" onChange={onTabChange} />
      </div>
    );
  }

  if (mode === "notifications") {
    return (
      <div className="app-shell">
        <AppHeader
          title={t("profile.menuNotifications")}
          onBack={() => setMode("home")}
        />
        {toast ? <p className="muted">{toast}</p> : null}
        <section className="home-card">
          <p className="muted">{t("notificationPrefs.webPushExplain")}</p>
          <SettingsSwitchRow
            label={t("notificationPrefs.eventReminders")}
            checked={profile.notificationPrefs.eventReminders}
            onCheckedChange={(next) => void onToggleReminders(next)}
          />
          <SettingsSwitchRow
            label={t("notificationPrefs.webPush")}
            checked={profile.notificationPrefs.webPush !== false}
            onCheckedChange={(next) => void onToggleWebPushPref(next)}
          />
          {isPushSupported() ? (
            pushDeviceOn ? (
              <p className="muted">{t("notificationPrefs.webPushEnabled")}</p>
            ) : isPwaStandalone() ? (
              <Button type="button" onClick={() => void onEnableDevicePush()}>
                {t("notificationPrefs.webPushEnable")}
              </Button>
            ) : (
              <p className="muted">{t("notificationPrefs.webPushNeedInstall")}</p>
            )
          ) : null}
        </section>
        <TabBar active="profile" onChange={onTabChange} />
      </div>
    );
  }

  if (mode === "privacy") {
    return (
      <div className="app-shell">
        <AppHeader title={t("profile.privacyTitle")} onBack={() => setMode("home")} />
        {toast ? <p className="muted">{toast}</p> : null}
        <section className="home-card">
          <p className="home-section-label">{t("profile.visibilityTitle")}</p>
          {(
            [
              ["showInCatalog", "profile.visCatalog", undefined],
              ["telegram", "profile.visTelegram", "profile.visTelegramHint"],
              ["about", "profile.visAbout", undefined],
              ["profession", "profile.visProfession", undefined],
            ] as const
          ).map(([key, label, hint]) => (
            <SettingsSwitchRow
              key={key}
              label={t(label)}
              description={hint ? t(hint) : undefined}
              checked={profile.visibilityFlags[key]}
              onCheckedChange={(next) => void onToggleVisibility(key, next)}
            />
          ))}
          {profile.erasure ? (
            <p className="muted">
              {t("profile.erasureStatus", {
                status: profile.erasure.status,
                due: profile.erasure.dueAt.slice(0, 10),
              })}
            </p>
          ) : (
            <Button type="button" variant="secondary" onClick={() => void onErasure()}>
              {t("profile.erasureRequest")}
            </Button>
          )}
          <p className="muted">{t("profile.privacyLinkStub")}</p>
          <p className="muted">{t("profile.supportLinkStub")}</p>
        </section>
        <TabBar active="profile" onChange={onTabChange} />
      </div>
    );
  }

  if (mode === "install") {
    return <InstallPrompt rememberSkip={false} onDone={() => setMode("home")} />;
  }

  const showPwaBanner = shouldShowPwaBanner({
    standalone: isPwaStandalone(),
    dismissed: Boolean(profile.notificationPrefs.pwaBannerDismissed),
  });

  return (
    <div className="app-shell">
      <AppHeader title={t("profile.title")} />
      {toast ? <p className="muted">{toast}</p> : null}

      <header className="profile-hero">
        <Avatar name={profile.displayName} src={avatarSrc} size="lg" />
        <h1 className="profile-hero__name">{profile.displayName}</h1>
        <p className="profile-hero__meta">
          {profile.membershipNumber}
          {profile.honorary ? ` · ${t("profile.honorary")}` : ""}
        </p>
      </header>

      <section className="home-card">
        <p className="home-section-label">{t("profile.tilesSection")}</p>
        <MetricTiles
          items={[
            { value: ratingValue, label: t("profile.tileRating") },
            { value: profile.membershipNumber, label: t("profile.tileMember") },
          ]}
        />
      </section>

      {showPwaBanner ? (
        <article className="home-card profile-pwa-banner">
          <p className="home-card__title">{t("profile.pwaBannerTitle")}</p>
          <p className="muted">{t("profile.pwaBanner")}</p>
          <div className="profile-pwa-banner__actions">
            <Button type="button" onClick={() => setMode("install")}>
              {t("profile.pwaOpenGuide")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => void onDismissPwa()}>
              {t("profile.pwaDismiss")}
            </Button>
          </div>
        </article>
      ) : null}

      <MemberRatingBlock
        rating={profile.rating}
        showMetrics={false}
        tournamentHistory={tournamentHistory}
        games={games}
      />

      <section className="home-card profile-menu">
        <SettingsRow label={t("profile.menuEdit")} onClick={() => setMode("edit")} />
        <SettingsRow label={t("profile.menuCard")} onClick={() => setShowCard(true)} />
        {onMyEvents ? (
          <SettingsRow label={t("myEvents.open")} onClick={onMyEvents} />
        ) : null}
        <SettingsRow
          label={t("profile.menuCatalog")}
          onClick={() => setShowCatalog(true)}
        />
        <SettingsRow
          label={t("profile.menuCheckin")}
          onClick={() => setShowCheckin(true)}
        />
        <SettingsRow label={t("profile.menuRating")} onClick={onRating} />
        <SettingsRow
          label={t("profile.menuNotifications")}
          onClick={() => setMode("notifications")}
        />
        <SettingsRow
          label={t("profile.menuPrivacy")}
          onClick={() => setMode("privacy")}
        />
        <SettingsRow
          label={`${t("profile.menuLanguage")} · ${languageLabel(
            normalizedLanguage(profile.language),
          )}`}
          onClick={() => setMode("language")}
        />
      </section>

      <section className="home-card profile-theme">
        <SettingsSwitchRow
          label={t("profile.themeLight")}
          checked={theme === "light"}
          onCheckedChange={(light) => setTheme(light ? "light" : "dark")}
        />
      </section>

      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          void logoutSession().then(() => window.location.reload());
        }}
      >
        {t("actions.signOut")}
      </Button>

      <TabBar active="profile" onChange={onTabChange} />
    </div>
  );
}
