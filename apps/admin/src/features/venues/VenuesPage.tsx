import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import type { VenueDetail } from "@lcc/contracts";
import {
  archiveVenue,
  createVenue,
  fileToBase64,
  listVenues,
  uploadVenueCover,
} from "./api.js";

export function VenuesPage() {
  const [items, setItems] = useState<VenueDetail[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [mapUrl, setMapUrl] = useState("");
  const [coverFileId, setCoverFileId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
    try {
      const { mime, contentBase64 } = await fileToBase64(file);
      const res = await uploadVenueCover(mime, contentBase64);
      if (!res.ok) {
        setError(t("admin.venuesUploadError"));
        return;
      }
      setCoverFileId(res.data.id);
    } catch {
      setError(t("admin.venuesUploadError"));
    }
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await createVenue({
      name,
      address,
      mapUrl: mapUrl || null,
      coverFileId,
    });
    if (!res.ok) {
      setError(t("admin.venuesActionError"));
      return;
    }
    setName("");
    setAddress("");
    setMapUrl("");
    setCoverFileId(null);
    void load();
  }

  async function onArchive(id: string) {
    const res = await archiveVenue(id);
    if (!res.ok) {
      setError(t("admin.venuesActionError"));
      return;
    }
    void load();
  }

  return (
    <div className="admin-panel">
      <h2>{t("admin.venuesTitle")}</h2>
      <label>
        <input
          type="checkbox"
          checked={includeArchived}
          onChange={(e) => setIncludeArchived(e.target.checked)}
        />{" "}
        {t("admin.venuesShowArchived")}
      </label>

      <form onSubmit={(e) => void onCreate(e)} className="stack">
        <h3>{t("admin.venuesCreate")}</h3>
        <label>
          {t("admin.venuesName")}
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label>
          {t("admin.venuesAddress")}
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            required
          />
        </label>
        <label>
          {t("admin.venuesMapUrl")}
          <input value={mapUrl} onChange={(e) => setMapUrl(e.target.value)} />
        </label>
        <label>
          {t("admin.venuesCover")}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void onUpload(e.target.files?.[0] ?? null)}
          />
        </label>
        {coverFileId ? <p className="muted">{coverFileId}</p> : null}
        <button type="submit">{t("admin.venuesSave")}</button>
      </form>

      {loading ? <p className="muted">{t("a11y.loading")}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {items.length === 0 && !loading ? (
        <p className="muted">{t("admin.venuesEmpty")}</p>
      ) : (
        <ul>
          {items.map((v) => (
            <li key={v.id}>
              <strong>{v.name}</strong> — {v.address}
              {v.archivedAt ? ` (${t("admin.venuesArchived")})` : null}
              {!v.archivedAt ? (
                <button type="button" onClick={() => void onArchive(v.id)}>
                  {t("admin.venuesArchive")}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
