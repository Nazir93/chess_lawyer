import { useEffect, useMemo, useRef, useState } from "react";
import { formatDateTime, t } from "@lcc/i18n";
import type { EventOrganizer, EventParticipant } from "@lcc/contracts";
import { Button } from "@lcc/ui";
import { MemberPicker } from "../members/MemberPicker.js";
import { getCatalogMember } from "../members/api.js";
import {
  assignOrganizer,
  checkInByNumber,
  checkInByRegistration,
  listOrganizers,
  listParticipants,
  onsiteRegister,
  promoteFromWaitlist,
} from "./api.js";
import { toCheckinCsv, type CheckinContactInfo } from "./checkin-csv.js";

type ContactInfo = CheckinContactInfo;

function registrationStatusLabel(status: string): string {
  switch (status) {
    case "registered":
      return t("status.registration.registered");
    case "waitlisted":
      return t("status.registration.waitlisted");
    case "offered":
      return t("status.registration.offered");
    case "offer_expired":
      return t("status.registration.offer_expired");
    case "cancelled":
      return t("status.registration.cancelled");
    case "attended":
      return t("status.registration.attended");
    case "no_show":
      return t("status.registration.no_show");
    default:
      return status;
  }
}

export function CheckinPanel({
  eventId,
  eventTitle,
  onClose,
  canManageOrganizers = false,
}: {
  eventId: string;
  eventTitle: string;
  onClose: () => void;
  canManageOrganizers?: boolean;
}) {
  const rootRef = useRef<HTMLElement | null>(null);
  const refreshGen = useRef(0);
  const contactsRef = useRef<Record<string, ContactInfo>>({});
  const [participants, setParticipants] = useState<EventParticipant[]>([]);
  const [capacity, setCapacity] = useState<number | null>(null);
  const [registeredCount, setRegisteredCount] = useState(0);
  const [organizers, setOrganizers] = useState<EventOrganizer[]>([]);
  const [organizerLabels, setOrganizerLabels] = useState<Record<string, string>>({});
  const [contacts, setContacts] = useState<Record<string, ContactInfo>>({});
  const [membershipNumber, setMembershipNumber] = useState("");
  const [organizerUserId, setOrganizerUserId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function fillMissingContacts(rows: EventParticipant[], gen: number) {
    const missing = rows.filter(
      (row) =>
        !(row.memberId in contactsRef.current) &&
        row.status !== "cancelled" &&
        row.status !== "offer_expired",
    );
    if (missing.length === 0) return;
    const extra: Record<string, ContactInfo> = {};
    await Promise.all(
      missing.map(async (row) => {
        try {
          const cat = await getCatalogMember(row.userId);
          extra[row.memberId] = {
            telegram: cat.ok ? (cat.data.telegramUsername ?? null) : null,
          };
        } catch {
          extra[row.memberId] = { telegram: null };
        }
      }),
    );
    setContacts((prev) => {
      const next = { ...prev, ...extra };
      contactsRef.current = next;
      return next;
    });
    if (gen !== refreshGen.current) return;
    const orgLabels: Record<string, string> = {};
    for (const row of rows) {
      orgLabels[row.userId] = `${row.displayName} · ${row.membershipNumber}`;
    }
    setOrganizerLabels(orgLabels);
  }

  async function refreshParticipants() {
    const gen = ++refreshGen.current;
    setLoading(true);
    setError(null);
    const p = await listParticipants(eventId);
    if (gen !== refreshGen.current) return;
    setLoading(false);
    if (!p.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    setParticipants(p.data.items);
    setCapacity(p.data.capacity);
    setRegisteredCount(p.data.registeredCount);
    void fillMissingContacts(p.data.items, gen);
  }

  async function refreshOrganizers() {
    if (!canManageOrganizers) return;
    const o = await listOrganizers(eventId);
    if (!o.ok) return;
    setOrganizers(o.data.items);
  }

  useEffect(() => {
    contactsRef.current = {};
    setContacts({});
    void refreshParticipants();
    void refreshOrganizers();
  }, [eventId, canManageOrganizers]);

  useEffect(() => {
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    rootRef.current?.focus();
  }, [eventId]);

  const mainRows = useMemo(
    () =>
      participants.filter((p) =>
        ["registered", "attended", "no_show"].includes(p.status),
      ),
    [participants],
  );
  const waitlistRows = useMemo(
    () =>
      participants
        .filter((p) => p.status === "waitlisted" || p.status === "offered")
        .slice()
        .sort((a, b) => (a.waitlistPosition ?? 9999) - (b.waitlistPosition ?? 9999)),
    [participants],
  );
  const offeredCount = useMemo(
    () => participants.filter((p) => p.status === "offered").length,
    [participants],
  );
  const freeSeatForWaitlist =
    capacity === null || registeredCount + offeredCount < capacity;

  async function onCheckinRow(p: EventParticipant) {
    if (p.status === "attended" || busyId) return;
    setBusyId(p.registrationId);
    setError(null);
    setMsg(null);
    const res = await checkInByRegistration(eventId, p.registrationId);
    setBusyId(null);
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    setMsg(t("admin.eventsCheckinSuccess"));
    void refreshParticipants();
  }

  async function onCheckinForm(e: React.FormEvent) {
    e.preventDefault();
    if (!membershipNumber.trim()) return;
    setError(null);
    setMsg(null);
    const res = await checkInByNumber(eventId, membershipNumber.trim());
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    setMsg(t("admin.eventsCheckinSuccess"));
    setMembershipNumber("");
    void refreshParticipants();
  }

  async function onOnsite() {
    if (!membershipNumber.trim()) return;
    setError(null);
    setMsg(null);
    const res = await onsiteRegister(eventId, membershipNumber.trim());
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    setMsg(t("admin.eventsCheckinSuccess"));
    setMembershipNumber("");
    void refreshParticipants();
  }

  async function onPromote(p: EventParticipant) {
    const canSeat = p.status === "offered" || freeSeatForWaitlist;
    if (!canSeat || busyId) return;
    setBusyId(p.registrationId);
    setError(null);
    setMsg(null);
    const res = await promoteFromWaitlist(eventId, p.registrationId);
    setBusyId(null);
    if (!res.ok) {
      void refreshParticipants();
      setError(
        res.code === "event_full"
          ? t("admin.eventsCheckinPromoteFull")
          : t("admin.eventsActionError"),
      );
      return;
    }
    setMsg(t("admin.eventsCheckinPromoteSuccess"));
    void refreshParticipants();
  }

  async function onAssignOrganizer(e: React.FormEvent) {
    e.preventDefault();
    if (!organizerUserId.trim()) return;
    const res = await assignOrganizer(eventId, organizerUserId.trim());
    if (!res.ok) {
      setError(t("admin.eventsActionError"));
      return;
    }
    setOrganizerUserId("");
    void refreshOrganizers();
  }

  function downloadCsv() {
    const blob = new Blob(["\uFEFF" + toCheckinCsv(participants, contacts)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `checkin-${eventId.slice(0, 8)}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function printDesk() {
    window.print();
  }

  return (
    <section
      ref={rootRef}
      className="stack events-checkin"
      tabIndex={-1}
      aria-labelledby="events-checkin-heading"
    >
      <div className="events-checkin-head">
        <div>
          <p className="eyebrow">{t("admin.eventsCheckinTitle")}</p>
          <h3 id="events-checkin-heading">{eventTitle}</h3>
        </div>
        <div className="admin-filters row-actions">
          <Button type="button" variant="secondary" onClick={downloadCsv}>
            {t("admin.eventsCheckinCsv")}
          </Button>
          <Button type="button" variant="secondary" onClick={printDesk}>
            {t("admin.eventsCheckinPrint")}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            {t("admin.eventsCheckinClose")}
          </Button>
        </div>
      </div>

      <form onSubmit={(e) => void onCheckinForm(e)} className="stack">
        <label className="admin-field">
          {t("admin.eventsCheckinNumber")}
          <input
            value={membershipNumber}
            onChange={(e) => setMembershipNumber(e.target.value)}
            autoComplete="off"
          />
        </label>
        <div className="row-actions">
          <Button type="submit">{t("admin.eventsCheckinSubmit")}</Button>
          <Button type="button" variant="secondary" onClick={() => void onOnsite()}>
            {t("admin.eventsOnsiteSubmit")}
          </Button>
        </div>
      </form>

      {msg ? <p className="muted">{msg}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {loading ? <p className="muted">{t("a11y.loading")}</p> : null}

      <h4>{t("admin.eventsCheckinMainList")}</h4>
      {mainRows.length === 0 && !loading ? (
        <p className="muted">{t("admin.eventsParticipantsEmpty")}</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table events-checkin-table">
            <thead>
              <tr>
                <th scope="col">{t("admin.eventsCheckinColPresent")}</th>
                <th scope="col">{t("admin.membersNumber")}</th>
                <th scope="col">{t("admin.eventsCheckinColName")}</th>
                <th scope="col">{t("admin.eventsCheckinColTelegram")}</th>
                <th scope="col">{t("admin.eventsFilterStatus")}</th>
                <th scope="col">{t("admin.eventsCheckinColAt")}</th>
              </tr>
            </thead>
            <tbody>
              {mainRows.map((p) => {
                const present = p.status === "attended";
                const tg = contacts[p.memberId]?.telegram;
                return (
                  <tr key={p.registrationId}>
                    <td>
                      <input
                        type="checkbox"
                        checked={present}
                        disabled={
                          present ||
                          busyId === p.registrationId ||
                          p.status !== "registered"
                        }
                        aria-label={t("admin.eventsCheckinMarkPresent", {
                          name: p.displayName,
                        })}
                        onChange={() => void onCheckinRow(p)}
                      />
                    </td>
                    <td>{p.membershipNumber}</td>
                    <td>{p.displayName}</td>
                    <td>
                      {tg ? (
                        <a
                          href={`https://t.me/${tg.replace(/^@/, "")}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          @{tg.replace(/^@/, "")}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{registrationStatusLabel(p.status)}</td>
                    <td>
                      {p.checkedInAt
                        ? formatDateTime(p.checkedInAt, {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h4>{t("admin.eventsCheckinWaitlist")}</h4>
      <p className="muted">{t("admin.eventsCheckinWaitlistHint")}</p>
      {waitlistRows.length === 0 ? (
        <p className="muted">{t("admin.eventsCheckinWaitlistEmpty")}</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table events-checkin-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">{t("admin.membersNumber")}</th>
                <th scope="col">{t("admin.eventsCheckinColName")}</th>
                <th scope="col">{t("admin.eventsCheckinColAction")}</th>
              </tr>
            </thead>
            <tbody>
              {waitlistRows.map((p) => (
                <tr key={p.registrationId}>
                  <td>{p.waitlistPosition ?? "—"}</td>
                  <td>{p.membershipNumber}</td>
                  <td>{p.displayName}</td>
                  <td>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={
                        (p.status !== "offered" && !freeSeatForWaitlist) ||
                        busyId === p.registrationId
                      }
                      onClick={() => void onPromote(p)}
                    >
                      {t("admin.eventsCheckinPromote")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canManageOrganizers ? (
        <>
          <h4>{t("admin.eventsOrganizersTitle")}</h4>
          <ul className="admin-list">
            {organizers.map((o) => (
              <li key={o.roleId}>
                {organizerLabels[o.userId] ?? o.userId.slice(0, 8)} ·{" "}
                {formatDateTime(o.grantedAt, {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </li>
            ))}
          </ul>
          <form onSubmit={(e) => void onAssignOrganizer(e)} className="stack">
            <MemberPicker
              label={t("admin.eventsOrganizerPick")}
              value={organizerUserId}
              onChange={(id) => setOrganizerUserId(id)}
              valueKind="userId"
            />
            <Button type="submit" disabled={!organizerUserId.trim()}>
              {t("admin.eventsOrganizerAssign")}
            </Button>
          </form>
        </>
      ) : null}
    </section>
  );
}
