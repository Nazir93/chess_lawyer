import { t, type MessageKey } from "@lcc/i18n";

const TITLE_KEYS: Record<string, MessageKey> = {
  "application.submitted": "admin.contentTemplateTitle.application_submitted",
  "application.needs_info": "admin.contentTemplateTitle.application_needs_info",
  "application.approved": "admin.contentTemplateTitle.application_approved",
  "application.rejected": "admin.contentTemplateTitle.application_rejected",
  "registration.created": "admin.contentTemplateTitle.registration_created",
  "registration.cancelled": "admin.contentTemplateTitle.registration_cancelled",
  "registration.waitlisted": "admin.contentTemplateTitle.registration_waitlisted",
  "seat_offer.created": "admin.contentTemplateTitle.seat_offer_created",
  "event.cancelled": "admin.contentTemplateTitle.event_cancelled",
  "event.updated": "admin.contentTemplateTitle.event_updated",
  "event.reminder.24h": "admin.contentTemplateTitle.event_reminder_24h",
  "event.reminder.2h": "admin.contentTemplateTitle.event_reminder_2h",
  "membership.suspended": "admin.contentTemplateTitle.membership_suspended",
  "membership.terminated": "admin.contentTemplateTitle.membership_terminated",
  "membership.restored": "admin.contentTemplateTitle.membership_restored",
  "club.announcement": "admin.contentTemplateTitle.club_announcement",
  "broadcast.manual": "admin.contentTemplateTitle.broadcast_manual",
  "event.announce": "admin.contentTemplateTitle.event_announce",
};

export function messageTemplateTitle(key: string): string {
  const msg = TITLE_KEYS[key];
  return msg ? t(msg) : key;
}
