import { pgEnum } from "drizzle-orm/pg-core";

export const userStatusEnum = pgEnum("user_status", ["active", "blocked"]);
export const authClientEnum = pgEnum("auth_client", ["miniapp", "pwa", "admin"]);
export const consentDocumentEnum = pgEnum("consent_document", [
  "privacy_policy",
  "membership_consent",
  "lead_consent",
]);
export const inviteKindEnum = pgEnum("invite_kind", ["named", "group"]);
export const inviteStatusEnum = pgEnum("invite_status", [
  "active",
  "exhausted",
  "expired",
  "revoked",
]);
export const applicationStatusEnum = pgEnum("application_status", [
  "draft",
  "submitted",
  "needs_info",
  "approved",
  "rejected",
  "withdrawn",
]);
export const membershipStatusEnum = pgEnum("membership_status", [
  "active",
  "suspended",
  "terminated",
]);
export const membershipTypeEnum = pgEnum("membership_type", [
  "regular",
  "honorary_only",
]);
export const roleNameEnum = pgEnum("role_name", ["organizer", "admin", "superadmin"]);
export const roleScopeTypeEnum = pgEnum("role_scope_type", ["global", "event"]);
export const fileKindEnum = pgEnum("file_kind", ["avatar", "venue"]);
export const eventTypeEnum = pgEnum("event_type", [
  "club_night",
  "tournament",
  "lecture",
  "other",
]);
export const eventStatusEnum = pgEnum("event_status", [
  "draft",
  "published",
  "registration_closed",
  "completed",
  "cancelled",
]);
export const registrationStatusEnum = pgEnum("registration_status", [
  "registered",
  "waitlisted",
  "offered",
  "offer_expired",
  "cancelled",
  "attended",
  "no_show",
]);
export const seatOfferStatusEnum = pgEnum("seat_offer_status", [
  "pending",
  "accepted",
  "expired",
  "cancelled",
]);
export const tournamentSystemEnum = pgEnum("tournament_system", [
  "swiss",
  "round_robin",
  "free_play",
]);
export const tournamentRatingPolicyEnum = pgEnum("tournament_rating_policy", [
  "rated",
  "unrated",
]);
export const tournamentStatusEnum = pgEnum("tournament_status", [
  "draft",
  "submitted",
  "published",
  "corrected",
]);
export const gameResultEnum = pgEnum("game_result", [
  "white_win",
  "black_win",
  "draw",
  "forfeit_white",
  "forfeit_black",
  "bye",
]);
export const notificationChannelEnum = pgEnum("notification_channel", [
  "in_app",
  "bot",
  "push",
]);
export const notificationDeliveryStatusEnum = pgEnum("notification_delivery_status", [
  "pending",
  "sent",
  "failed",
  "skipped",
]);
export const leadContactKindEnum = pgEnum("lead_contact_kind", ["telegram", "phone"]);
export const leadStatusEnum = pgEnum("lead_status", [
  "new",
  "contacted",
  "invited",
  "declined",
  "spam",
]);
export const leadSourceEnum = pgEnum("lead_source", ["site_form", "manual", "other"]);
