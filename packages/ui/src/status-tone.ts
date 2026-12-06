import type { BadgeTone } from "./components/primitives.js";

const map: Record<string, BadgeTone> = {
  "event.draft": "neutral",
  "event.published": "success",
  "event.registration_closed": "warning",
  "event.completed": "success",
  "event.cancelled": "danger",
  "registration.registered": "success",
  "registration.waitlisted": "warning",
  "registration.offered": "warning",
  "registration.offer_expired": "muted",
  "registration.cancelled": "muted",
  "registration.attended": "success",
  "registration.no_show": "danger",
  "membership.active": "success",
  "membership.suspended": "warning",
  "membership.terminated": "danger",
  "application.draft": "neutral",
  "application.submitted": "warning",
  "application.needs_info": "warning",
  "application.approved": "success",
  "application.rejected": "danger",
  "application.withdrawn": "muted",
  "tournament.draft": "neutral",
  "tournament.submitted": "warning",
  "tournament.published": "success",
  "tournament.corrected": "warning",
};

export function statusTone(domain: string, status: string): BadgeTone {
  return map[`${domain}.${status}`] ?? "neutral";
}
