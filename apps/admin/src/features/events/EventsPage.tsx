import { useEffect, useState } from "react";
import { t } from "@lcc/i18n";
import type {
  EventListItem,
  EventOrganizer,
  EventParticipant,
  EventType,
  VenueDetail,
} from "@lcc/contracts";
import {
  announceEvent,
  assignOrganizer,
  cancelEvent,
  checkInByNumber,
  completeEvent,
  createEvent,
  listAdminEvents,
  listOrganizers,
  listParticipants,
  listVenuesForEvents,
  onsiteRegister,
  publishEvent,
} from "./api.js";

export function EventsPage({
  focusEventId,
}: {
  focusEventId?: string;
} = {}) {
  const [items, setItems] = useState<EventListItem[]>([]);
  const [venues, setVenues] = useState<VenueDetail[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [type, setType] = useState<EventType>("club_night");
  const [venueId, setVenueId] = useState("");
  const [title, setTitle] = useState("");
  const [startAt, setStartAt] = useState("");
  const [capacity, setCapacity] = useState("");
  const [description, setDescription] = useState("");
  const [freePlayAfter, setFreePlayAfter] = useState(false);
  const [system, setSystem] = useState<"swiss" | "round_robin" | "free_play">("swiss");
  const [timeControl, setTimeControl] = useState("rapid 15+10");
  const [rounds, setRounds] = useState("5");
  const [ratingPolicy, setRatingPolicy] = useState<"rated" | "unrated">("rated");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [announcingId, setAnnouncingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkinEventId, setCheckinEventId] = useState<string | null>(
    focusEventId ?? null,
  );
  const [participants, setParticipants] = useState<EventParticipant[]>([]);
  const [organizers, setOrganizers] = useState<EventOrganizer[]>([]);
  const [membershipNumber, setMembershipNumber] = useState("");
  const [organizerUserId, setOrganizerUserId] = useState("");
  const [checkinMsg, setCheckinMsg] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    const [ev, vn] = await Promise.all([
      listAdminEvents(statusFilter || undefined),
      listVenuesForEvents(),
    ]);
    setLoading(false);
    if (!ev.ok || !vn.ok) {
      setError(t("admin.eventsLoadError"));
      return;
    }
    setItems(ev.data.items);
    const active = vn.data.items.filter((v) => !v.archivedAt);
    setVenues(active);
    if (!venueId && active[0]) setVenueId(active[0].id);
  }

  useEffect(() => {
    void load();
  }, [statusFilter]);

  useEffect(() => {
    if (focusEventId) {
      void openCheckin(focusEventId);
    }
  }, [focusEventId]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!venueId || !startAt) return;
    const body = {
      type,
      venueId,
      title: title || undefined,
      description: description || null,
      startAt: new Date(startAt).toISOString(),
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
    };
    const res = await createEvent(body);
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    setTitle("");
    setDescription("");
    setCapacity("");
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

  async function onCancel(id: string) {
    const reason = window.prompt(t("admin.eventsCancelPrompt"));
    if (!reason?.trim()) return;
    const res = await cancelEvent(id, reason.trim());
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    void load();
  }

  async function onComplete(id: string) {
    const res = await completeEvent(id);
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    void load();
  }

  async function openCheckin(id: string) {
    setCheckinEventId(id);
    setCheckinMsg(null);
    setError(null);
    const [p, o] = await Promise.all([listParticipants(id), listOrganizers(id)]);
    if (!p.ok || !o.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    setParticipants(p.data.items);
    setOrganizers(o.data.items);
  }

  async function refreshCheckin() {
    if (!checkinEventId) return;
    await openCheckin(checkinEventId);
  }

  async function onCheckin(e: React.FormEvent) {
    e.preventDefault();
    if (!checkinEventId || !membershipNumber.trim()) return;
    const res = await checkInByNumber(checkinEventId, membershipNumber.trim());
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    setCheckinMsg(t("admin.eventsCheckinSuccess"));
    setMembershipNumber("");
    void refreshCheckin();
  }

  async function onOnsite() {
    if (!checkinEventId || !membershipNumber.trim()) return;
    const res = await onsiteRegister(checkinEventId, membershipNumber.trim());
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    setCheckinMsg(t("admin.eventsCheckinSuccess"));
    setMembershipNumber("");
    void refreshCheckin();
  }

  async function onAssignOrganizer(e: React.FormEvent) {
    e.preventDefault();
    if (!checkinEventId || !organizerUserId.trim()) return;
    const res = await assignOrganizer(checkinEventId, organizerUserId.trim());
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    setOrganizerUserId("");
    void refreshCheckin();
  }

  return (
    <div>
      <h2>{t("admin.eventsTitle")}</h2>
      <label>
        {t("admin.eventsFilterStatus")}
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">{t("admin.eventsFilterAll")}</option>
          <option value="draft">{t("status.event.draft")}</option>
          <option value="published">{t("status.event.published")}</option>
          <option value="registration_closed">
            {t("status.event.registration_closed")}
          </option>
          <option value="completed">{t("status.event.completed")}</option>
          <option value="cancelled">{t("status.event.cancelled")}</option>
        </select>
      </label>

      <form onSubmit={(e) => void onCreate(e)} className="stack">
        <h3>{t("admin.eventsCreate")}</h3>
        <label>
          {t("admin.eventsType")}
          <select value={type} onChange={(e) => setType(e.target.value as EventType)}>
            <option value="club_night">{t("events.typeClubNight")}</option>
            <option value="tournament">{t("events.typeTournament")}</option>
            <option value="lecture">{t("events.typeLecture")}</option>
            <option value="other">{t("events.typeOther")}</option>
          </select>
        </label>
        <label>
          {t("admin.eventsVenue")}
          <select value={venueId} onChange={(e) => setVenueId(e.target.value)} required>
            {venues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("admin.eventsTitleField")}
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("admin.eventsTitleHint")}
          />
        </label>
        <label>
          {t("admin.eventsStartAt")}
          <input
            type="datetime-local"
            value={startAt}
            onChange={(e) => setStartAt(e.target.value)}
            required
          />
        </label>
        <label>
          {t("admin.eventsCapacity")}
          <input
            type="number"
            min={1}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            placeholder={t("admin.eventsCapacityUnlimited")}
          />
        </label>
        <label>
          {t("admin.eventsDescription")}
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={freePlayAfter}
            onChange={(e) => setFreePlayAfter(e.target.checked)}
          />{" "}
          {t("admin.eventsFreePlay")}
        </label>
        {type === "tournament" ? (
          <>
            <label>
              {t("admin.eventsSystem")}
              <select
                value={system}
                onChange={(e) => setSystem(e.target.value as typeof system)}
              >
                <option value="swiss">swiss</option>
                <option value="round_robin">round_robin</option>
                <option value="free_play">free_play</option>
              </select>
            </label>
            <label>
              {t("admin.eventsTimeControl")}
              <input
                value={timeControl}
                onChange={(e) => setTimeControl(e.target.value)}
                required
              />
            </label>
            <label>
              {t("admin.eventsRounds")}
              <input
                type="number"
                min={0}
                value={rounds}
                onChange={(e) => setRounds(e.target.value)}
              />
            </label>
            <label>
              {t("admin.eventsRatingPolicy")}
              <select
                value={ratingPolicy}
                onChange={(e) => setRatingPolicy(e.target.value as typeof ratingPolicy)}
              >
                <option value="rated">{t("admin.eventsRated")}</option>
                <option value="unrated">{t("admin.eventsUnrated")}</option>
              </select>
            </label>
          </>
        ) : null}
        <button type="submit" disabled={venues.length === 0}>
          {t("admin.eventsSave")}
        </button>
      </form>

      {loading ? <p className="muted">{t("a11y.loading")}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {notice ? <p className="muted">{notice}</p> : null}
      {items.length === 0 && !loading ? (
        <p className="muted">{t("admin.eventsEmpty")}</p>
      ) : (
        <ul>
          {items.map((ev) => (
            <li key={ev.id}>
              <strong>{ev.title}</strong> · {ev.status} · {ev.startAt}
              <br />
              <span className="muted">
                {ev.venueName ?? "—"} · {ev.regulation}
              </span>
              <div>
                {ev.status === "draft" ? (
                  <button type="button" onClick={() => void onPublish(ev.id)}>
                    {t("admin.eventsPublish")}
                  </button>
                ) : null}
                {ev.status === "draft" ||
                ev.status === "published" ||
                ev.status === "registration_closed" ? (
                  <button type="button" onClick={() => void onCancel(ev.id)}>
                    {t("admin.eventsCancel")}
                  </button>
                ) : null}
                {ev.status === "published" || ev.status === "registration_closed" ? (
                  <>
                    <button
                      type="button"
                      disabled={announcingId === ev.id}
                      onClick={() => void onAnnounce(ev.id)}
                    >
                      {t("admin.eventsAnnounce")}
                    </button>{" "}
                    <button type="button" onClick={() => void onComplete(ev.id)}>
                      {t("admin.eventsComplete")}
                    </button>
                  </>
                ) : null}
                <button type="button" onClick={() => void openCheckin(ev.id)}>
                  {t("admin.eventsCheckinOpen")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {checkinEventId ? (
        <section className="stack">
          <h3>{t("admin.eventsCheckinTitle")}</h3>
          <form onSubmit={(e) => void onCheckin(e)} className="stack">
            <label>
              {t("admin.eventsCheckinNumber")}
              <input
                value={membershipNumber}
                onChange={(e) => setMembershipNumber(e.target.value)}
              />
            </label>
            <div>
              <button type="submit">{t("admin.eventsCheckinSubmit")}</button>{" "}
              <button type="button" onClick={() => void onOnsite()}>
                {t("admin.eventsOnsiteSubmit")}
              </button>
            </div>
          </form>
          {checkinMsg ? <p className="muted">{checkinMsg}</p> : null}
          {participants.length === 0 ? (
            <p className="muted">{t("admin.eventsParticipantsEmpty")}</p>
          ) : (
            <ul>
              {participants.map((p) => (
                <li key={p.registrationId}>
                  {p.displayName} · {p.membershipNumber} · {p.status}
                  {p.checkedInAt ? " · ✓" : ""}
                </li>
              ))}
            </ul>
          )}
          <h4>{t("admin.eventsOrganizersTitle")}</h4>
          <ul>
            {organizers.map((o) => (
              <li key={o.roleId}>
                {o.userId} · {o.grantedAt}
              </li>
            ))}
          </ul>
          <form onSubmit={(e) => void onAssignOrganizer(e)} className="stack">
            <label>
              {t("admin.eventsOrganizerUserId")}
              <input
                value={organizerUserId}
                onChange={(e) => setOrganizerUserId(e.target.value)}
              />
            </label>
            <button type="submit">{t("admin.eventsOrganizerAssign")}</button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
