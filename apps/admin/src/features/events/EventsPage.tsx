import { useEffect, useState } from "react";
import { formatDateTime, t } from "@lcc/i18n";
import type { EventListItem, EventType, VenueDetail } from "@lcc/contracts";
import { Button, Switch } from "@lcc/ui";
import { useFilePreview } from "../../lib/file-preview.js";
import { CheckinPanel } from "./CheckinPanel.js";
import { fileToBase64, uploadVenueCover } from "../venues/api.js";
import {
  announceEvent,
  cancelEvent,
  completeEvent,
  createEvent,
  getAdminEvent,
  listAdminEvents,
  listVenuesForEvents,
  patchEvent,
  publishEvent,
} from "./api.js";

function EventCoverThumb({ fileId, title }: { fileId: string | null; title: string }) {
  const src = useFilePreview(fileId);
  if (!fileId) return null;
  if (!src) return <div className="venue-cover-thumb venue-cover-thumb--pending" />;
  return <img className="venue-cover-thumb" src={src} alt={title} />;
}

function sitePrivacyHref(): string {
  const origin =
    import.meta.env.VITE_SITE_ORIGIN?.replace(/\/$/, "") || "https://lawyerchess.com";
  return `${origin}/privacy/`;
}

function httpsMapUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatEventWhen(iso: string): string {
  return `${formatDateTime(iso, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })} ${t("admin.eventsTimeMskSuffix")}`;
}

function eventStatusLabel(status: string): string {
  switch (status) {
    case "draft":
      return t("status.event.draft");
    case "published":
      return t("status.event.published");
    case "registration_closed":
      return t("status.event.registration_closed");
    case "completed":
      return t("status.event.completed");
    case "cancelled":
      return t("status.event.cancelled");
    default:
      return status;
  }
}

export function EventsPage({
  focusEventId,
  canManage = false,
  onEventFocus,
  onEventList,
}: {
  focusEventId?: string;
  canManage?: boolean;
  onEventFocus?: (eventId: string) => void;
  onEventList?: () => void;
} = {}) {
  const [items, setItems] = useState<EventListItem[]>([]);
  const [venues, setVenues] = useState<VenueDetail[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<EventType>("club_night");
  const [venueId, setVenueId] = useState("");
  const [title, setTitle] = useState("");
  const [startAt, setStartAt] = useState("");
  const [cutoffAt, setCutoffAt] = useState("");
  const [capacity, setCapacity] = useState("");
  const [description, setDescription] = useState("");
  const [coverFileId, setCoverFileId] = useState<string | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const [freePlayAfter, setFreePlayAfter] = useState(false);
  const [system, setSystem] = useState<"swiss" | "round_robin" | "free_play">("swiss");
  const [timeControl, setTimeControl] = useState("rapid 15+10");
  const [rounds, setRounds] = useState("5");
  const [ratingPolicy, setRatingPolicy] = useState<"rated" | "unrated">("rated");
  const [privacyPolicyAck, setPrivacyPolicyAck] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [announcingId, setAnnouncingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkinEventId, setCheckinEventId] = useState<string | null>(
    focusEventId ?? null,
  );

  async function load() {
    setLoading(true);
    setError(null);
    const [ev, vn] = await Promise.all([
      listAdminEvents(statusFilter || undefined),
      listVenuesForEvents(),
    ]);
    setLoading(false);
    if (!ev.ok) {
      setError(t("admin.eventsLoadError"));
      return;
    }
    // Default list hides cancelled clutter (cancel ≠ hard delete; filter «Отменено» still works).
    setItems(
      statusFilter
        ? ev.data.items
        : ev.data.items.filter((row) => row.status !== "cancelled"),
    );
    if (vn.ok) {
      const active = vn.data.items.filter((v) => !v.archivedAt);
      setVenues(active);
      if (!venueId && active[0]) setVenueId(active[0].id);
    }
  }

  useEffect(() => {
    void load();
  }, [statusFilter]);

  useEffect(() => {
    setCheckinEventId(focusEventId ?? null);
  }, [focusEventId]);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setCapacity("");
    setStartAt("");
    setCutoffAt("");
    setCoverFileId(null);
    setFreePlayAfter(false);
    setType("club_night");
    setSystem("swiss");
    setTimeControl("rapid 15+10");
    setRounds("5");
    setRatingPolicy("rated");
    setPrivacyPolicyAck(false);
    setVenueId(venues[0]?.id ?? "");
    setNotice(null);
    setError(null);
  }

  async function onCoverFile(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setCoverBusy(true);
    setError(null);
    try {
      const { mime, contentBase64 } = await fileToBase64(file);
      const res = await uploadVenueCover(mime, contentBase64);
      if (!res.ok) {
        setError(t("admin.eventsActionError"));
        return;
      }
      setCoverFileId(res.data.id);
      setNotice(t("admin.eventsCoverReady"));
    } finally {
      setCoverBusy(false);
    }
  }

  const selectedVenue = venues.find((v) => v.id === venueId) ?? null;
  const mapHref = httpsMapUrl(selectedVenue?.mapUrl);

  async function fillFromEvent(ev: EventListItem, mode: "edit" | "duplicate") {
    setError(null);
    setNotice(null);
    const detail = await getAdminEvent(ev.id);
    if (!detail.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    const d = detail.data;
    setEditingId(mode === "edit" ? d.id : null);
    setType(d.type);
    setVenueId(d.venue?.id ?? "");
    setTitle(
      mode === "duplicate" ? `${d.title}${t("admin.eventsCopySuffix")}` : d.title,
    );
    setStartAt(mode === "duplicate" ? "" : toLocalInput(d.startAt));
    setCutoffAt(mode === "duplicate" ? "" : toLocalInput(d.cutoffAt));
    setCapacity(d.capacity != null ? String(d.capacity) : "");
    setDescription(d.description ?? "");
    // Coalesced coverFileId equals venue cover when no event override.
    setCoverFileId(
      d.coverFileId && d.coverFileId !== d.venue?.coverFileId ? d.coverFileId : null,
    );
    setFreePlayAfter(Boolean(d.freePlayAfter));
    setPrivacyPolicyAck(false);
    if (d.tournament) {
      setSystem(d.tournament.system);
      setTimeControl(d.tournament.timeControl);
      setRounds(String(d.tournament.rounds));
      setRatingPolicy(d.tournament.ratingPolicy);
    } else {
      setSystem("swiss");
      setTimeControl("rapid 15+10");
      setRounds("5");
      setRatingPolicy("rated");
    }
    if (mode === "duplicate") {
      setNotice(t("admin.eventsDuplicateHint"));
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function startEdit(ev: EventListItem) {
    await fillFromEvent(ev, "edit");
  }

  async function startDuplicate(ev: EventListItem) {
    await fillFromEvent(ev, "duplicate");
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!venueId || !startAt) return;
    const startIso = new Date(startAt).toISOString();
    const cutoffIso = cutoffAt ? new Date(cutoffAt).toISOString() : undefined;

    if (editingId) {
      if (capacity && Number(capacity) > 0) {
        const current = items.find((x) => x.id === editingId);
        if (
          current?.registeredCount != null &&
          Number(capacity) < current.registeredCount
        ) {
          if (!window.confirm(t("admin.eventsEditCapacityWarn"))) return;
        }
      }
      const res = await patchEvent(editingId, {
        title: title || undefined,
        venueId,
        coverFileId,
        description: description || null,
        startAt: startIso,
        cutoffAt: cutoffIso,
        capacity: capacity ? Number(capacity) : null,
        freePlayAfter,
        tournament:
          type === "tournament"
            ? {
                system,
                timeControl,
                rounds: Number(rounds) || 0,
                ratingPolicy,
              }
            : undefined,
      });
      if (!res.ok) {
        setError(t("admin.eventsActionError"));
        return;
      }
      resetForm();
      void load();
      return;
    }

    if (!privacyPolicyAck) {
      setError(t("admin.eventsPrivacyAck"));
      return;
    }
    const body = {
      type,
      venueId,
      coverFileId,
      title: title || undefined,
      description: description || null,
      startAt: startIso,
      cutoffAt: cutoffIso,
      capacity: capacity ? Number(capacity) : null,
      freePlayAfter,
      privacyPolicyAck: true as const,
      tournament:
        type === "tournament"
          ? {
              system,
              timeControl,
              rounds: Number(rounds) || 0,
              ratingPolicy,
            }
          : undefined,
    };
    const res = await createEvent(body);
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    resetForm();
    void load();
  }

  async function onPublish(id: string) {
    const res = await publishEvent(id);
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    void load();
  }

  async function onAnnounce(id: string) {
    if (announcingId) return;
    if (!window.confirm(t("admin.eventsAnnounceConfirm"))) return;
    setAnnouncingId(id);
    setError(null);
    setNotice(null);
    const res = await announceEvent(id, crypto.randomUUID());
    setAnnouncingId(null);
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    setNotice(t("admin.eventsAnnounceOk"));
  }

  async function onCancel(id: string, presetReason?: string) {
    const reason = presetReason ?? window.prompt(t("admin.eventsCancelPrompt")) ?? "";
    if (!reason.trim()) return;
    const res = await cancelEvent(id, reason.trim());
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    if (editingId === id) resetForm();
    void load();
  }

  async function onUnpublish(id: string) {
    if (!window.confirm(t("admin.eventsUnpublishConfirm"))) return;
    const reason = window.prompt(t("admin.eventsCancelPrompt"));
    if (!reason?.trim()) return;
    await onCancel(id, reason.trim());
  }

  async function onDeleteDraft(id: string) {
    if (!window.confirm(t("admin.eventsDeleteDraftConfirm"))) return;
    await onCancel(id, t("admin.eventsDeleteTestDraft"));
  }

  async function onComplete(id: string) {
    const res = await completeEvent(id);
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    void load();
  }

  const checkinTitle =
    items.find((x) => x.id === checkinEventId)?.title ?? t("admin.eventsCheckinTitle");

  const editable =
    !editingId ||
    items.find((x) => x.id === editingId)?.status === "draft" ||
    items.find((x) => x.id === editingId)?.status === "published";

  return (
    <div className="admin-panel events-page">
      <h2>{t("admin.eventsTitle")}</h2>
      <label className="admin-field">
        {t("admin.eventsFilterStatus")}
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">{t("admin.eventsFilterActive")}</option>
          <option value="draft">{t("status.event.draft")}</option>
          <option value="published">{t("status.event.published")}</option>
          <option value="registration_closed">
            {t("status.event.registration_closed")}
          </option>
          <option value="completed">{t("status.event.completed")}</option>
          <option value="cancelled">{t("status.event.cancelled")}</option>
        </select>
      </label>

      {canManage ? (
        <form onSubmit={(e) => void onSubmit(e)} className="stack events-create">
          <h3>{editingId ? t("admin.eventsEdit") : t("admin.eventsCreate")}</h3>
          <p className="eyebrow">{t("admin.eventsCreateSectionBasics")}</p>
          <label className="admin-field">
            {t("admin.eventsType")}
            <select
              value={type}
              onChange={(e) => {
                const next = e.target.value as EventType;
                setType(next);
                if (next !== "tournament") {
                  setSystem("swiss");
                  setTimeControl("rapid 15+10");
                  setRounds("5");
                  setRatingPolicy("rated");
                }
              }}
              disabled={Boolean(editingId)}
            >
              <option value="club_night">{t("events.typeClubNight")}</option>
              <option value="tournament">{t("events.typeTournament")}</option>
              <option value="lecture">{t("events.typeLecture")}</option>
              <option value="other">{t("events.typeOther")}</option>
            </select>
          </label>
          <label className="admin-field">
            {t("admin.eventsVenue")}
            <select
              value={venueId}
              onChange={(e) => setVenueId(e.target.value)}
              required
            >
              {venueId && !selectedVenue ? (
                <option value={venueId} disabled>
                  {venueId}
                </option>
              ) : null}
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          <div className="events-venue-preview" aria-live="polite">
            {selectedVenue ? (
              <>
                <EventCoverThumb
                  fileId={selectedVenue.coverFileId}
                  title={selectedVenue.name}
                />
                <div>
                  <strong>{selectedVenue.name}</strong>
                  <p className="muted">{selectedVenue.address}</p>
                  {mapHref ? (
                    <a href={mapHref} target="_blank" rel="noopener noreferrer">
                      {t("admin.eventsVenueMapOpen")}
                    </a>
                  ) : (
                    <p className="muted">{t("admin.eventsVenueMapMissing")}</p>
                  )}
                </div>
              </>
            ) : (
              <p className="muted">{t("admin.eventsVenuePreviewEmpty")}</p>
            )}
          </div>
          <label className="admin-field">
            {t("admin.eventsCover")}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={coverBusy}
              onChange={(e) => void onCoverFile(e.target.files)}
            />
            <span className="muted">{t("admin.eventsCoverFromVenueHint")}</span>
          </label>
          {coverFileId ? (
            <div className="venues-cover-preview">
              <EventCoverThumb fileId={coverFileId} title={title || "cover"} />
              <button type="button" onClick={() => setCoverFileId(null)}>
                {t("admin.eventsCoverClear")}
              </button>
            </div>
          ) : null}
          <label className="admin-field">
            {t("admin.eventsTitleField")}
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("admin.eventsTitleHint")}
            />
          </label>
          <label className="admin-field">
            {t("admin.eventsStartAt")}
            <input
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              required
            />
          </label>
          <label className="admin-field">
            {t("admin.eventsCutoffAt")}
            <input
              type="datetime-local"
              value={cutoffAt}
              onChange={(e) => setCutoffAt(e.target.value)}
            />
            <span className="muted">{t("admin.eventsCutoffHint")}</span>
          </label>
          <label className="admin-field">
            {t("admin.eventsCapacity")}
            <input
              type="number"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              placeholder={t("admin.eventsCapacityUnlimited")}
            />
          </label>
          <label className="admin-field">
            {t("admin.eventsDescription")}
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </label>

          <p className="eyebrow">{t("admin.eventsCreateSectionToggles")}</p>
          <div className="admin-toggle-card">
            <div>
              <strong>{t("admin.eventsFreePlay")}</strong>
              <p className="muted">{t("admin.eventsFreePlayHint")}</p>
            </div>
            <Switch
              checked={freePlayAfter}
              onCheckedChange={setFreePlayAfter}
              aria-label={t("admin.eventsFreePlay")}
            />
          </div>
          {type === "tournament" ? (
            <>
              <p className="eyebrow">{t("admin.eventsCreateSectionTournament")}</p>
              <div className="admin-toggle-card">
                <div>
                  <strong>{t("admin.eventsUnrated")}</strong>
                  <p className="muted">{t("admin.eventsUnratedHint")}</p>
                </div>
                <Switch
                  checked={ratingPolicy === "unrated"}
                  onCheckedChange={(on) => setRatingPolicy(on ? "unrated" : "rated")}
                  aria-label={t("admin.eventsUnrated")}
                />
              </div>
              <label className="admin-field">
                {t("admin.eventsSystem")}
                <select
                  value={system}
                  onChange={(e) => setSystem(e.target.value as typeof system)}
                >
                  <option value="swiss">{t("admin.eventsSystemSwiss")}</option>
                  <option value="round_robin">
                    {t("admin.eventsSystemRoundRobin")}
                  </option>
                  <option value="free_play">{t("admin.eventsSystemFreePlay")}</option>
                </select>
              </label>
              <label className="admin-field">
                {t("admin.eventsTimeControl")}
                <input
                  value={timeControl}
                  onChange={(e) => setTimeControl(e.target.value)}
                  required
                />
              </label>
              <label className="admin-field">
                {t("admin.eventsRounds")}
                <input
                  type="number"
                  min={0}
                  value={rounds}
                  onChange={(e) => setRounds(e.target.value)}
                />
              </label>
            </>
          ) : (
            <div className="admin-toggle-card">
              <div>
                <strong>{t("admin.eventsUnratedLocked")}</strong>
                <p className="muted">{t("admin.eventsUnratedLockedHint")}</p>
              </div>
              <Switch
                checked={false}
                disabled
                onCheckedChange={() => undefined}
                aria-label={t("admin.eventsUnratedLocked")}
              />
            </div>
          )}
          {!editingId ? (
            <label className="admin-field events-privacy-ack">
              <span
                className="row-actions"
                style={{ gap: "0.5rem", alignItems: "flex-start" }}
              >
                <input
                  type="checkbox"
                  checked={privacyPolicyAck}
                  onChange={(e) => setPrivacyPolicyAck(e.target.checked)}
                  required
                />
                <span>
                  {t("admin.eventsPrivacyAck")}{" "}
                  <a href={sitePrivacyHref()} target="_blank" rel="noopener noreferrer">
                    {t("admin.eventsPrivacyLink")}
                  </a>
                </span>
              </span>
            </label>
          ) : null}
          <div className="admin-filters row-actions">
            <Button
              type="submit"
              disabled={
                venues.length === 0 || !editable || (!editingId && !privacyPolicyAck)
              }
            >
              {editingId ? t("admin.eventsEditSave") : t("admin.eventsSave")}
            </Button>
            {editingId ? (
              <Button
                type="button"
                variant="secondary"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  resetForm();
                }}
              >
                {t("admin.eventsEditCancel")}
              </Button>
            ) : null}
          </div>
        </form>
      ) : null}

      {loading ? <p className="muted">{t("a11y.loading")}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {notice ? <p className="muted">{notice}</p> : null}
      {items.length === 0 && !loading ? (
        <p className="muted">{t("admin.eventsEmpty")}</p>
      ) : (
        <ul className="admin-list">
          {items.map((ev) => (
            <li key={ev.id} className="events-list-item">
              <EventCoverThumb fileId={ev.coverFileId} title={ev.title} />
              <div>
                <strong>{ev.title}</strong>
                <p className="muted">
                  {eventStatusLabel(ev.status)} · {formatEventWhen(ev.startAt)}
                </p>
                <p className="muted">
                  {ev.venueName ?? "—"} · {ev.regulation}
                </p>
                {!ev.coverFileId ? (
                  <p className="muted">{t("admin.eventsCoverFromVenueHint")}</p>
                ) : null}
              </div>
              <div className="admin-filters row-actions">
                {canManage && (ev.status === "draft" || ev.status === "published") ? (
                  <button type="button" onClick={() => void startEdit(ev)}>
                    {t("admin.eventsEditAction")}
                  </button>
                ) : null}
                {canManage ? (
                  <button type="button" onClick={() => void startDuplicate(ev)}>
                    {t("admin.eventsDuplicate")}
                  </button>
                ) : null}
                {canManage && ev.status === "draft" ? (
                  <>
                    <button type="button" onClick={() => void onPublish(ev.id)}>
                      {t("admin.eventsPublish")}
                    </button>
                    <button type="button" onClick={() => void onDeleteDraft(ev.id)}>
                      {t("admin.eventsDeleteDraft")}
                    </button>
                  </>
                ) : null}
                {canManage && ev.status === "published" ? (
                  <button type="button" onClick={() => void onUnpublish(ev.id)}>
                    {t("admin.eventsUnpublish")}
                  </button>
                ) : null}
                {canManage &&
                (ev.status === "published" || ev.status === "registration_closed") ? (
                  <button type="button" onClick={() => void onCancel(ev.id)}>
                    {t("admin.eventsCancel")}
                  </button>
                ) : null}
                {canManage &&
                (ev.status === "published" || ev.status === "registration_closed") ? (
                  <>
                    <button
                      type="button"
                      disabled={announcingId === ev.id}
                      onClick={() => void onAnnounce(ev.id)}
                    >
                      {t("admin.eventsAnnounce")}
                    </button>
                    <button type="button" onClick={() => void onComplete(ev.id)}>
                      {t("admin.eventsComplete")}
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setCheckinEventId(ev.id);
                    onEventFocus?.(ev.id);
                  }}
                >
                  {t("admin.eventsCheckinOpen")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {checkinEventId ? (
        <CheckinPanel
          eventId={checkinEventId}
          eventTitle={checkinTitle}
          canManageOrganizers={canManage}
          onClose={() => {
            setCheckinEventId(null);
            onEventList?.();
          }}
        />
      ) : null}
    </div>
  );
}
