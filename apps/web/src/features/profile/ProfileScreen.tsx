import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import type { MyProfile } from "@lcc/contracts";
import { Button, EmptyState } from "@lcc/ui";
import { CatalogScreen } from "../catalog/CatalogScreen.js";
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

export function ProfileScreen({
  onHome,
  onEvents,
  onRating,
}: {
  onHome: () => void;
  onEvents: () => void;
  onRating: () => void;
}) {
  const [showCatalog, setShowCatalog] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [showCheckin, setShowCheckin] = useState(false);
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pushDeviceOn, setPushDeviceOn] = useState(false);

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
    if (isPushSupported()) {
      void navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => setPushDeviceOn(Boolean(sub)))
        .catch(() => setPushDeviceOn(false));
    }
  }

  useEffect(() => {
    void load();
  }, []);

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

  async function onPickAvatar(file: File | null) {
    if (!file) return;
    const mime = file.type;
    if (mime !== "image/jpeg" && mime !== "image/png" && mime !== "image/webp") {
      setToast(t("profile.avatarTypeError"));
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
      setToast(t("profile.avatarError"));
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
        <p>{t("auth.splashLoading")}</p>
      </div>
    );
  }

  const avatarSrc = fileUrl(profile.avatarUrl);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>{t("profile.title")}</h1>
          <p className="muted">
            {profile.membershipNumber}
            {profile.honorary ? ` · ${t("profile.honorary")}` : ""}
          </p>
        </div>
      </header>

      {toast ? <p className="toast">{toast}</p> : null}

      {!profile.notificationPrefs.pwaBannerDismissed ? (
        <article className="card">
          <p>{t("profile.pwaBanner")}</p>
          <Button type="button" onClick={() => void onDismissPwa()}>
            {t("profile.pwaDismiss")}
          </Button>
        </article>
      ) : null}

      <p>
        <Button type="button" onClick={() => setShowCard(true)}>
          {t("card.open")}
        </Button>{" "}
        <Button type="button" onClick={() => setShowCatalog(true)}>
          {t("catalog.open")}
        </Button>{" "}
        <Button type="button" onClick={() => setShowCheckin(true)}>
          {t("checkin.open")}
        </Button>
      </p>

      <section>
        <h2>{t("profile.photo")}</h2>
        {avatarSrc ? (
          <img
            src={avatarSrc}
            alt=""
            width={96}
            height={96}
            style={{ borderRadius: "50%", objectFit: "cover" }}
          />
        ) : (
          <p className="muted">{t("profile.noPhoto")}</p>
        )}
        <label className="muted">
          {t("actions.upload")}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void onPickAvatar(e.target.files?.[0] ?? null)}
          />
        </label>
        {profile.avatarFileId ? (
          <Button type="button" onClick={() => void onRemoveAvatar()}>
            {t("actions.remove")}
          </Button>
        ) : null}
      </section>

      <section>
        <h2>{t("profile.aboutSection")}</h2>
        <label>
          {t("profile.displayName")}
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={120}
          />
        </label>
        <label>
          {t("profile.about")}
          <textarea
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            maxLength={2000}
            rows={3}
          />
        </label>
        <label>
          {t("profile.profession")}
          <input
            value={profession}
            onChange={(e) => setProfession(e.target.value)}
            maxLength={120}
          />
        </label>
        <label>
          {t("profile.specialization")}
          <input
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
            maxLength={120}
          />
        </label>
        <label>
          {t("profile.externalRating")}
          <input
            value={externalRating}
            onChange={(e) => setExternalRating(e.target.value)}
            maxLength={120}
          />
        </label>
        <label>
          {t("profile.externalRatingUrl")}
          <input
            value={externalRatingUrl}
            onChange={(e) => setExternalRatingUrl(e.target.value)}
            maxLength={500}
          />
        </label>
        <Button type="button" disabled={saving} onClick={() => void onSaveProfile()}>
          {t("profile.save")}
        </Button>
      </section>

      <MemberRatingBlock rating={profile.rating} />
      <p>
        <button type="button" onClick={onRating}>
          {t("clubRating.openTable")}
        </button>
      </p>

      <section>
        <h2>{t("profile.visibilityTitle")}</h2>
        {(
          [
            ["showInCatalog", "profile.visCatalog"],
            ["telegram", "profile.visTelegram"],
            ["about", "profile.visAbout"],
            ["profession", "profile.visProfession"],
          ] as const
        ).map(([key, label]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={profile.visibilityFlags[key]}
              onChange={(e) => void onToggleVisibility(key, e.target.checked)}
            />{" "}
            {t(label)}
          </label>
        ))}
      </section>

      <section>
        <h2>{t("notificationPrefs.title")}</h2>
        <p className="muted">{t("notificationPrefs.webPushExplain")}</p>
        <label>
          <input
            type="checkbox"
            checked={profile.notificationPrefs.eventReminders}
            onChange={(e) => void onToggleReminders(e.target.checked)}
          />{" "}
          {t("notificationPrefs.eventReminders")}
        </label>
        <label>
          <input
            type="checkbox"
            checked={profile.notificationPrefs.webPush !== false}
            onChange={(e) => void onToggleWebPushPref(e.target.checked)}
          />{" "}
          {t("notificationPrefs.webPush")}
        </label>
        {isPushSupported() ? (
          pushDeviceOn ? (
            <p className="muted">{t("notificationPrefs.webPushEnabled")}</p>
          ) : isPwaStandalone() ? (
            <p>
              <Button type="button" onClick={() => void onEnableDevicePush()}>
                {t("notificationPrefs.webPushEnable")}
              </Button>
            </p>
          ) : (
            <p className="muted">{t("notificationPrefs.webPushNeedInstall")}</p>
          )
        ) : null}
      </section>

      <section>
        <h2>{t("profile.privacyTitle")}</h2>
        {profile.erasure ? (
          <p className="muted">
            {t("profile.erasureStatus", {
              status: profile.erasure.status,
              due: profile.erasure.dueAt.slice(0, 10),
            })}
          </p>
        ) : (
          <Button type="button" onClick={() => void onErasure()}>
            {t("profile.erasureRequest")}
          </Button>
        )}
        <p className="muted">{t("profile.privacyLinkStub")}</p>
        <p className="muted">{t("profile.supportLinkStub")}</p>
      </section>

      <p>
        <Button
          type="button"
          onClick={() => {
            void logoutSession().then(() => window.location.reload());
          }}
        >
          {t("actions.signOut")}
        </Button>
      </p>

      <nav className="bottom-nav" aria-label={t("a11y.mainNav")}>
        <button type="button" onClick={onHome}>
          {t("nav.home")}
        </button>
        <button type="button" onClick={onEvents}>
          {t("nav.events")}
        </button>
        <button type="button" onClick={onRating}>
          {t("nav.rating")}
        </button>
        <button type="button" aria-current="page">
          {t("nav.profile")}
        </button>
      </nav>
    </div>
  );
}
