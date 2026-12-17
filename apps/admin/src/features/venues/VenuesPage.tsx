import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import type { VenueDetail } from "@lcc/contracts";
import { useFilePreview } from "../../lib/file-preview.js";
import {
  archiveVenue,
  createVenue,
  fileToBase64,
  listVenues,
  patchVenue,
  uploadVenueCover,
} from "./api.js";

type FormState = {
  name: string;
  address: string;
  metro: string;
  mapUrl: string;
  coverFileId: string | null;
};

const emptyForm = (): FormState => ({
  name: "",
  address: "",
  metro: "",
  mapUrl: "",
  coverFileId: null,
});

function CoverThumb({
  fileId,
  alt,
  className,
}: {
  fileId: string | null | undefined;
  alt: string;
  className?: string;
}) {
  const src = useFilePreview(fileId);
  if (!fileId) return null;
  if (!src) {
    return (
      <div
        className={`venue-cover-thumb venue-cover-thumb--pending ${className ?? ""}`}
      />
    );
  }
  return <img className={`venue-cover-thumb ${className ?? ""}`} src={src} alt={alt} />;
}

export function VenuesPage() {
  const [items, setItems] = useState<VenueDetail[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    const res = await listVenues(includeArchived);
    setLoading(false);
    if (!res.ok) {
      setError(t("admin.venuesLoadError"));
      return;
    }
    setItems(res.data.items);
  }

  useEffect(() => {
    void load();
  }, [includeArchived]);

  async function onUpload(file: File | null) {
    if (!file) return;
    setError(null);
    const mime = file.type;
    if (mime !== "image/jpeg" && mime !== "image/png" && mime !== "image/webp") {
      setError(t("admin.venuesUploadTypeError"));
      return;
    }
    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(t("admin.venuesUploadTooLarge"));
      return;
    }
    setUploading(true);
    try {
      const { mime: encodedMime, contentBase64 } = await fileToBase64(file);
      const res = await uploadVenueCover(encodedMime, contentBase64);
      if (!res.ok) {
        setError(
          res.status === 413
            ? t("admin.venuesUploadTooLarge")
            : res.code
              ? `${t("admin.venuesUploadError")} (${res.status}: ${res.code})`
              : t("admin.venuesUploadError"),
        );
        return;
      }
      setForm((f) => ({ ...f, coverFileId: res.data.id }));
    } catch {
      setError(t("admin.venuesUploadError"));
    } finally {
      setUploading(false);
    }
  }

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm());
    setFormOpen(true);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startEdit(v: VenueDetail) {
    setEditingId(v.id);
    setForm({
      name: v.name,
      address: v.address,
      metro: v.metro ?? "",
      mapUrl: v.mapUrl ?? "",
      coverFileId: v.coverFileId,
    });
    setFormOpen(true);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm());
    setFormOpen(false);
    setError(null);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const body = {
      name: form.name,
      address: form.address,
      metro: form.metro || null,
      mapUrl: form.mapUrl || null,
      coverFileId: form.coverFileId,
    };
    const res = editingId ? await patchVenue(editingId, body) : await createVenue(body);
    if (!res.ok) {
      setError(t("admin.venuesActionError"));
      return;
    }
    cancelEdit();
    void load();
  }

  async function onArchive(id: string) {
    if (!window.confirm(t("admin.venuesArchiveConfirm"))) return;
    const res = await archiveVenue(id);
    if (!res.ok) {
      setError(t("admin.venuesActionError"));
      return;
    }
    if (editingId === id) cancelEdit();
    void load();
  }

  return (
    <div className="admin-panel venues-page">
      <div className="venues-page-head">
        <h2>{t("admin.venuesTitle")}</h2>
        {!formOpen ? (
          <button type="button" onClick={startCreate}>
            {t("admin.venuesCreate")}
          </button>
        ) : null}
      </div>
      <label className="admin-field venues-archived-toggle">
        <input
          type="checkbox"
          checked={includeArchived}
          onChange={(e) => setIncludeArchived(e.target.checked)}
        />{" "}
        {t("admin.venuesShowArchived")}
      </label>

      {formOpen ? (
        <form onSubmit={(e) => void onSubmit(e)} className="stack venues-form">
          <h3>{editingId ? t("admin.venuesEdit") : t("admin.venuesCreate")}</h3>
          <label className="admin-field">
            {t("admin.venuesName")}
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
          </label>
          <label className="admin-field">
            {t("admin.venuesAddress")}
            <input
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              required
            />
          </label>
          <label className="admin-field">
            {t("admin.venuesMetro")}
            <input
              value={form.metro}
              onChange={(e) => setForm((f) => ({ ...f, metro: e.target.value }))}
              maxLength={80}
            />
          </label>
          <p className="muted">{t("admin.venuesDirectionsHint")}</p>
          <label className="admin-field">
            {t("admin.venuesMapUrl")}
            <input
              value={form.mapUrl}
              onChange={(e) => setForm((f) => ({ ...f, mapUrl: e.target.value }))}
            />
          </label>
          <label className="admin-field">
            {t("admin.venuesCover")}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={(e) => void onUpload(e.target.files?.[0] ?? null)}
            />
          </label>
          {form.coverFileId ? (
            <div className="venues-cover-preview">
              <CoverThumb
                fileId={form.coverFileId}
                alt={form.name || t("admin.venuesCover")}
              />
              <div>
                <p className="muted">{t("admin.venuesCoverReady")}</p>
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, coverFileId: null }))}
                >
                  {t("admin.venuesCoverClear")}
                </button>
              </div>
            </div>
          ) : null}
          <div className="admin-filters row-actions">
            <button type="submit" disabled={uploading}>
              {editingId ? t("admin.venuesSaveEdit") : t("admin.venuesSave")}
            </button>
            <button type="button" onClick={cancelEdit}>
              {t("admin.venuesEditCancel")}
            </button>
          </div>
        </form>
      ) : null}

      {loading ? <p className="muted">{t("a11y.loading")}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {items.length === 0 && !loading ? (
        <p className="muted">{t("admin.venuesEmpty")}</p>
      ) : (
        <ul className="admin-list venues-list">
          {items.map((v) => (
            <li key={v.id} className="venues-list-item">
              <CoverThumb fileId={v.coverFileId} alt={v.name} />
              <div className="venues-list-body">
                <strong>{v.name}</strong>
                <p className="muted">
                  {v.metro ? `${v.metro} · ${v.address}` : v.address}
                </p>
                {v.archivedAt ? (
                  <p className="muted">{t("admin.venuesArchived")}</p>
                ) : null}
              </div>
              <div className="admin-filters row-actions">
                {!v.archivedAt ? (
                  <>
                    <button type="button" onClick={() => startEdit(v)}>
                      {t("admin.venuesEditAction")}
                    </button>
                    <button type="button" onClick={() => void onArchive(v.id)}>
                      {t("admin.venuesArchive")}
                    </button>
                  </>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
