import { useEffect, useState } from "react";
import { t, type MessageKey } from "@lcc/i18n";
import type {
  AnnouncementDetail,
  BroadcastReason,
  MessageTemplateItem,
} from "@lcc/contracts";
import {
  createAnnouncement,
  listAnnouncements,
  listMessageTemplates,
  patchAnnouncement,
  patchMessageTemplate,
  previewBroadcast,
  publishAnnouncement,
  sendBroadcast,
  sendBroadcastTest,
  unpublishAnnouncement,
} from "./api.js";
import { messageTemplateTitle } from "./template-titles.js";
import { fileToBase64, uploadVenueCover } from "../venues/api.js";
import { useFilePreview } from "../../lib/file-preview.js";

const SAMPLE_PLACEHOLDER_KEYS: Record<string, MessageKey> = {
  title: "admin.contentSample.title",
  body: "admin.contentSample.body",
  name: "admin.contentSample.name",
  event_title: "admin.contentSample.event_title",
  eventTitle: "admin.contentSample.eventTitle",
  date: "admin.contentSample.date",
  venue: "admin.contentSample.venue",
};

type Tab = "announcements" | "templates" | "broadcast";

const REASON_KEYS: Record<BroadcastReason, MessageKey> = {
  club_notice: "admin.contentReasonClubNotice",
  event_reminder_extra: "admin.contentReasonEventReminder",
  safety: "admin.contentReasonSafety",
  other: "admin.contentReasonOther",
};

const STATUS_KEYS: Record<string, MessageKey> = {
  draft: "admin.contentStatusDraft",
  published: "admin.contentStatusPublished",
  unpublished: "admin.contentStatusUnpublished",
};

function newIdemKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `broadcast-${Date.now()}`;
}

export function ContentPage() {
  const [tab, setTab] = useState<Tab>("announcements");
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<AnnouncementDetail[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageFileId, setImageFileId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBodyAnn, setEditBodyAnn] = useState("");
  const [editImageFileId, setEditImageFileId] = useState<string | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const createImagePreview = useFilePreview(imageFileId);
  const editImagePreview = useFilePreview(editImageFileId);
  const [notifyOnPublish, setNotifyOnPublish] = useState(false);
  const [templates, setTemplates] = useState<MessageTemplateItem[]>([]);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [editTplBody, setEditTplBody] = useState("");
  const [editDefault, setEditDefault] = useState("");
  const [editPlaceholders, setEditPlaceholders] = useState<string[]>([]);
  const [estimate, setEstimate] = useState<number | null>(null);
  const [bReason, setBReason] = useState<BroadcastReason>("club_notice");
  const [bNote, setBNote] = useState("");
  const [bTitle, setBTitle] = useState("");
  const [bBody, setBBody] = useState("");
  const [bKey, setBKey] = useState(newIdemKey);
  const [bPending, setBPending] = useState(false);
  const [bToast, setBToast] = useState<string | null>(null);

  async function loadAnnouncements() {
    setError(null);
    const res = await listAnnouncements(statusFilter || undefined);
    if (!res.ok) {
      setError(t("admin.contentLoadError"));
      return;
    }
    setItems(res.data.items);
  }

  async function loadTemplates() {
    setError(null);
    const res = await listMessageTemplates();
    if (!res.ok) {
      setError(t("admin.contentLoadError"));
      return;
    }
    setTemplates(res.data.items);
  }

  useEffect(() => {
    if (tab === "announcements") void loadAnnouncements();
    if (tab === "templates") void loadTemplates();
    if (tab === "broadcast") {
      void previewBroadcast().then((res) => {
        if (res.ok) setEstimate(res.data.recipientEstimate);
      });
    }
  }, [tab, statusFilter]);

  async function uploadImage(fileList: FileList | null, target: "create" | "edit") {
    const file = fileList?.[0];
    if (!file) return;
    setImageBusy(true);
    setError(null);
    try {
      const { mime, contentBase64 } = await fileToBase64(file);
      const res = await uploadVenueCover(mime, contentBase64);
      if (!res.ok) {
        setError(t("admin.contentActionError"));
        return;
      }
      if (target === "create") setImageFileId(res.data.id);
      else setEditImageFileId(res.data.id);
    } finally {
      setImageBusy(false);
    }
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await createAnnouncement({
      title,
      body,
      imageFileId,
    });
    if (!res.ok) {
      setError(t("admin.contentActionError"));
      return;
    }
    setTitle("");
    setBody("");
    setImageFileId(null);
    void loadAnnouncements();
  }

  async function onPublish(row: AnnouncementDetail) {
    const notify = row.status === "unpublished" ? notifyOnPublish : true;
    const res = await publishAnnouncement(row.id, notify);
    if (!res.ok) {
      setError(t("admin.contentActionError"));
      return;
    }
    setNotifyOnPublish(false);
    void loadAnnouncements();
  }

  async function onUnpublish(id: string) {
    const res = await unpublishAnnouncement(id);
    if (!res.ok) {
      setError(t("admin.contentActionError"));
      return;
    }
    void loadAnnouncements();
  }

  async function onSaveAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!editId) return;
    const res = await patchAnnouncement(editId, {
      title: editTitle,
      body: editBodyAnn,
      imageFileId: editImageFileId,
    });
    if (!res.ok) {
      setError(t("admin.contentActionError"));
      return;
    }
    setEditId(null);
    void loadAnnouncements();
  }

  async function onSaveTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!editKey) return;
    const res = await patchMessageTemplate(editKey, editTplBody);
    if (!res.ok) {
      setError(t("admin.contentActionError"));
      return;
    }
    setEditKey(null);
    void loadTemplates();
  }

  function renderTemplatePreview(body: string, placeholders: string[]): string {
    let out = body;
    for (const key of placeholders) {
      const sampleKey = SAMPLE_PLACEHOLDER_KEYS[key];
      const sample = sampleKey ? t(sampleKey) : `«${key}»`;
      out = out.replaceAll(`{{${key}}}`, sample);
    }
    return out;
  }

  async function onBroadcastTest() {
    if (bPending) return;
    if (!bTitle.trim() || !bBody.trim() || !bNote.trim()) {
      setError(t("admin.contentBroadcastNeedFields"));
      return;
    }
    setBPending(true);
    setError(null);
    setBToast(null);
    const res = await sendBroadcastTest({
      reason: bReason,
      note: bNote,
      title: bTitle,
      body: bBody,
    });
    setBPending(false);
    if (!res.ok) {
      setError(t("admin.contentActionError"));
      return;
    }
    setBToast(t("admin.contentBroadcastTestSent"));
  }

  async function onBroadcast(e: React.FormEvent) {
    e.preventDefault();
    if (bPending) return;
    const msg = `${t("admin.contentBroadcastConfirm")} (${t("admin.contentBroadcastEstimate")}: ${estimate ?? "…"})`;
    if (!window.confirm(msg)) return;
    setBPending(true);
    setError(null);
    setBToast(null);
    const res = await sendBroadcast(
      { reason: bReason, note: bNote, title: bTitle, body: bBody },
      bKey,
    );
    setBPending(false);
    if (!res.ok) {
      setError(t("admin.contentActionError"));
      return;
    }
    setBNote("");
    setBTitle("");
    setBBody("");
    setBKey(newIdemKey());
    setBToast(t("admin.contentBroadcastSent"));
  }

  return (
    <div className="admin-panel">
      <h2>{t("admin.contentTitle")}</h2>
      <div className="admin-filters admin-tabs">
        {(
          [
            ["announcements", "admin.contentTabAnnouncements"],
            ["templates", "admin.contentTabTemplates"],
            ["broadcast", "admin.contentTabBroadcast"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-current={tab === key ? "page" : undefined}
            onClick={() => setTab(key)}
          >
            {t(label)}
          </button>
        ))}
      </div>
      {error ? <p className="error">{error}</p> : null}

      {tab === "announcements" ? (
        <>
          <label>
            {t("admin.contentStatusFilter")}{" "}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">{t("admin.contentStatusAll")}</option>
              <option value="draft">{t("admin.contentStatusDraft")}</option>
              <option value="published">{t("admin.contentStatusPublished")}</option>
              <option value="unpublished">{t("admin.contentStatusUnpublished")}</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={notifyOnPublish}
              onChange={(e) => setNotifyOnPublish(e.target.checked)}
            />{" "}
            {t("admin.contentNotifyRepublish")}
          </label>
          <form onSubmit={onCreate} className="stack">
            <h3>{t("admin.contentCreate")}</h3>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("admin.contentTitleField")}
              required
              maxLength={200}
            />
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t("admin.contentBodyField")}
              required
              rows={4}
              maxLength={8000}
            />
            <label className="admin-field">
              {t("admin.contentImage")}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={imageBusy}
                onChange={(e) => void uploadImage(e.target.files, "create")}
              />
            </label>
            {imageFileId && createImagePreview ? (
              <div className="venues-cover-preview">
                <img className="venue-cover-thumb" src={createImagePreview} alt="" />
                <button type="button" onClick={() => setImageFileId(null)}>
                  {t("admin.contentImageClear")}
                </button>
              </div>
            ) : null}
            <button type="submit">{t("admin.contentSaveDraft")}</button>
          </form>
          {editId ? (
            <form onSubmit={onSaveAnnouncement} className="stack">
              <h3>{t("admin.contentEdit")}</h3>
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
                maxLength={200}
              />
              <textarea
                value={editBodyAnn}
                onChange={(e) => setEditBodyAnn(e.target.value)}
                required
                rows={4}
                maxLength={8000}
              />
              <label className="admin-field">
                {t("admin.contentImage")}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={imageBusy}
                  onChange={(e) => void uploadImage(e.target.files, "edit")}
                />
              </label>
              {editImageFileId && editImagePreview ? (
                <div className="venues-cover-preview">
                  <img className="venue-cover-thumb" src={editImagePreview} alt="" />
                  <button type="button" onClick={() => setEditImageFileId(null)}>
                    {t("admin.contentImageClear")}
                  </button>
                </div>
              ) : null}
              <button type="submit">{t("actions.update")}</button>
              <button
                type="button"
                onClick={() => {
                  setEditId(null);
                  setEditImageFileId(null);
                }}
              >
                {t("actions.cancel")}
              </button>
            </form>
          ) : null}
          <ul className="event-list">
            {items.map((row) => (
              <li key={row.id}>
                <strong>{row.title}</strong>{" "}
                <span className="muted">
                  ({t(STATUS_KEYS[row.status] ?? "admin.contentStatusAll")})
                </span>
                <div className="row-actions">
                  {row.status !== "published" ? (
                    <button type="button" onClick={() => void onPublish(row)}>
                      {t("admin.contentPublish")}
                    </button>
                  ) : (
                    <button type="button" onClick={() => void onUnpublish(row.id)}>
                      {t("admin.contentUnpublish")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditId(row.id);
                      setEditTitle(row.title);
                      setEditBodyAnn(row.body);
                      setEditImageFileId(row.imageFileId);
                    }}
                  >
                    {t("admin.contentEdit")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {tab === "templates" ? (
        <>
          <ul className="event-list">
            {templates.map((row) => (
              <li key={row.key}>
                <strong>{messageTemplateTitle(row.key)}</strong>
                <p className="muted">
                  <code>{row.key}</code>
                  {!row.wired ? ` · ${t("admin.contentUnwired")}` : ""}
                </p>
                <pre className="muted">{row.body.slice(0, 160)}</pre>
                <button
                  type="button"
                  onClick={() => {
                    setEditKey(row.key);
                    setEditTplBody(row.body);
                    setEditDefault(row.defaultBody);
                    setEditPlaceholders(row.allowedPlaceholders);
                  }}
                >
                  {t("admin.contentEdit")}
                </button>
              </li>
            ))}
          </ul>
          {editKey ? (
            <form onSubmit={onSaveTemplate} className="stack">
              <h3>
                {t("admin.contentEditTemplate")}: {messageTemplateTitle(editKey)}
              </h3>
              <p className="muted">
                <code>{editKey}</code>
              </p>
              <p className="muted">
                {t("admin.contentTemplateDefault")}: {editDefault}
              </p>
              {editPlaceholders.length > 0 ? (
                <p className="muted">
                  {t("admin.contentTemplatePlaceholders")}:{" "}
                  {editPlaceholders.map((p) => `{{${p}}}`).join(", ")}
                </p>
              ) : null}
              <textarea
                value={editTplBody}
                onChange={(e) => setEditTplBody(e.target.value)}
                rows={6}
                maxLength={4000}
                required
              />
              <div className="invites-panel">
                <h4>{t("admin.contentTemplatePreview")}</h4>
                <pre className="muted">
                  {renderTemplatePreview(editTplBody, editPlaceholders)}
                </pre>
              </div>
              <button type="button" onClick={() => setEditTplBody(editDefault)}>
                {t("admin.contentTemplateReset")}
              </button>
              <button type="submit">{t("actions.update")}</button>
              <button type="button" onClick={() => setEditKey(null)}>
                {t("actions.cancel")}
              </button>
            </form>
          ) : null}
        </>
      ) : null}

      {tab === "broadcast" ? (
        <form onSubmit={onBroadcast} className="stack">
          <p className="muted">
            {t("admin.contentBroadcastEstimate")}: {estimate ?? "…"} ·{" "}
            {t("admin.contentBroadcastSegmentHint")}
          </p>
          <label>
            {t("admin.contentBroadcastReason")}
            <select
              value={bReason}
              onChange={(e) => setBReason(e.target.value as BroadcastReason)}
            >
              {(Object.keys(REASON_KEYS) as BroadcastReason[]).map((r) => (
                <option key={r} value={r}>
                  {t(REASON_KEYS[r])}
                </option>
              ))}
            </select>
          </label>
          <input
            value={bNote}
            onChange={(e) => setBNote(e.target.value)}
            placeholder={t("admin.contentBroadcastNote")}
            required
            maxLength={500}
          />
          <input
            value={bTitle}
            onChange={(e) => setBTitle(e.target.value)}
            placeholder={t("admin.contentTitleField")}
            required
            maxLength={200}
          />
          <textarea
            value={bBody}
            onChange={(e) => setBBody(e.target.value)}
            placeholder={t("admin.contentBodyField")}
            required
            rows={5}
            maxLength={8000}
          />
          {bTitle || bBody ? (
            <div className="invites-panel">
              <h4>{t("admin.contentBroadcastPreview")}</h4>
              <strong>{bTitle || "—"}</strong>
              <pre className="muted">{bBody || "—"}</pre>
            </div>
          ) : null}
          {bToast ? <p className="ok">{bToast}</p> : null}
          <div className="row-actions">
            <button
              type="button"
              disabled={bPending}
              onClick={() => void onBroadcastTest()}
            >
              {t("admin.contentBroadcastTest")}
            </button>
            <button type="submit" disabled={bPending}>
              {t("admin.contentBroadcastSend")}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
