import { z } from "zod";

export const HealthLiveResponseSchema = z.object({
  status: z.literal("ok"),
});

export const HealthReadyResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  checks: z.object({
    postgres: z.enum(["up", "down"]),
  }),
});

export type HealthLiveResponse = z.infer<typeof HealthLiveResponseSchema>;
export type HealthReadyResponse = z.infer<typeof HealthReadyResponseSchema>;

export const ErrorBodySchema = z.object({
  code: z.string(),
  message: z.string(),
  requestId: z.string().optional(),
});

export type ErrorBody = z.infer<typeof ErrorBodySchema>;

export const MeRoleSchema = z.object({
  role: z.enum(["organizer", "admin", "superadmin"]),
  scopeType: z.enum(["global", "event"]),
  scopeId: z.string().nullable(),
});

export const MeResponseSchema = z.object({
  userId: z.string().uuid().nullable(),
  base: z.enum([
    "anonymous",
    "blocked",
    "restricted_visitor",
    "visitor",
    "candidate",
    "member",
  ]),
  membershipStatus: z.enum(["active", "suspended", "terminated"]).nullable(),
  membershipNumber: z.string().nullable(),
  displayName: z.string().nullable(),
  honorary: z.boolean().nullable(),
  roles: z.array(MeRoleSchema),
  capabilities: z.array(z.string()),
});

export type MeResponse = z.infer<typeof MeResponseSchema>;

export const NotificationPrefsSchema = z.object({
  eventReminders: z.boolean(),
  webPush: z.boolean().optional(),
  pwaBannerDismissed: z.boolean().optional(),
});
export type NotificationPrefs = z.infer<typeof NotificationPrefsSchema>;

export const PushSubscribeBodySchema = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(1).max(512),
    auth: z.string().min(1).max(512),
  }),
});
export type PushSubscribeBody = z.infer<typeof PushSubscribeBodySchema>;

export const PushUnsubscribeBodySchema = z.object({
  endpoint: z.string().url().max(2048).optional(),
});
export type PushUnsubscribeBody = z.infer<typeof PushUnsubscribeBodySchema>;

export const PushVapidPublicKeyResponseSchema = z.object({
  publicKey: z.string().min(1),
});
export type PushVapidPublicKeyResponse = z.infer<
  typeof PushVapidPublicKeyResponseSchema
>;

export const VisibilityFlagsSchema = z.object({
  telegram: z.boolean(),
  about: z.boolean(),
  profession: z.boolean(),
  showInCatalog: z.boolean(),
});
export type VisibilityFlags = z.infer<typeof VisibilityFlagsSchema>;

export const MemberRatingSummarySchema = z.object({
  rating: z.number().int(),
  provisional: z.boolean(),
  delta: z.number().int().nullable(),
  wins: z.number().int().nonnegative(),
  draws: z.number().int().nonnegative(),
  losses: z.number().int().nonnegative(),
  ratedGamesCount: z.number().int().nonnegative(),
  tournamentsCount: z.number().int().nonnegative(),
});
export type MemberRatingSummary = z.infer<typeof MemberRatingSummarySchema>;

export const MemberTournamentHistoryItemSchema = z.object({
  eventId: z.string().uuid(),
  tournamentId: z.string().uuid(),
  title: z.string(),
  startAt: z.string().datetime(),
  ratingPolicy: z.enum(["rated", "unrated"]),
  place: z.number().int().positive().nullable(),
  points: z.number().nullable(),
  ratingDelta: z.number().int().nullable(),
});
export type MemberTournamentHistoryItem = z.infer<
  typeof MemberTournamentHistoryItemSchema
>;

export const MemberGameHistoryItemSchema = z.object({
  tournamentId: z.string().uuid(),
  eventId: z.string().uuid(),
  roundNo: z.number().int().nullable(),
  boardNo: z.number().int().nullable(),
  color: z.enum(["white", "black"]),
  result: z.enum(["win", "draw", "loss"]),
  timeControl: z.string(),
  opponentLabel: z.string(),
  opponentUserId: z.string().uuid().nullable(),
});
export type MemberGameHistoryItem = z.infer<typeof MemberGameHistoryItemSchema>;

export const RatingLeaderboardRowSchema = z.object({
  rank: z.number().int().positive(),
  membershipId: z.string().uuid(),
  userId: z.string().uuid(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  rating: z.number().int(),
  delta: z.number().int().nullable(),
  provisional: z.boolean(),
  tournamentsCount: z.number().int().nonnegative(),
  ratedGamesCount: z.number().int().nonnegative(),
  catalogVisible: z.boolean(),
});
export type RatingLeaderboardRow = z.infer<typeof RatingLeaderboardRowSchema>;

export const RatingLeaderboardResponseSchema = z.object({
  items: z.array(RatingLeaderboardRowSchema),
  nextCursor: z.string().nullable(),
});
export type RatingLeaderboardResponse = z.infer<typeof RatingLeaderboardResponseSchema>;

export const HomeRecentResultsSchema = z.object({
  eventId: z.string().uuid(),
  title: z.string(),
  startAt: z.string().datetime(),
  top: z.array(
    z.object({
      place: z.number().int().positive(),
      displayName: z.string(),
      points: z.number(),
    }),
  ),
});
export type HomeRecentResults = z.infer<typeof HomeRecentResultsSchema>;

export const MyProfileSchema = z.object({
  displayName: z.string(),
  about: z.string().nullable(),
  profession: z.string().nullable(),
  specialization: z.string().nullable(),
  externalRating: z.string().nullable(),
  externalRatingUrl: z.string().nullable(),
  avatarFileId: z.string().uuid().nullable(),
  avatarUrl: z.string().nullable(),
  visibilityFlags: VisibilityFlagsSchema,
  language: z.string(),
  notificationPrefs: NotificationPrefsSchema,
  membershipNumber: z.string(),
  membershipStatus: z.enum(["active", "suspended", "terminated"]),
  honorary: z.boolean(),
  rating: MemberRatingSummarySchema,
  erasure: z
    .object({
      id: z.string().uuid(),
      status: z.string(),
      dueAt: z.string().datetime(),
    })
    .nullable(),
});
export type MyProfile = z.infer<typeof MyProfileSchema>;

export const PatchMyProfileBodySchema = z.object({
  displayName: z.string().min(1).max(120).optional(),
  about: z.string().max(2000).nullable().optional(),
  profession: z.string().max(120).nullable().optional(),
  specialization: z.string().max(120).nullable().optional(),
  externalRating: z.string().max(120).nullable().optional(),
  externalRatingUrl: z.string().max(500).nullable().optional(),
});
export type PatchMyProfileBody = z.infer<typeof PatchMyProfileBodySchema>;

export const PatchMySettingsBodySchema = z.object({
  language: z.enum(["ru", "en"]).optional(),
  visibilityFlags: VisibilityFlagsSchema.partial().optional(),
  notificationPrefs: NotificationPrefsSchema.partial().optional(),
  pwaBannerDismissed: z.boolean().optional(),
});
export type PatchMySettingsBody = z.infer<typeof PatchMySettingsBodySchema>;

export const CatalogMemberListItemSchema = z.object({
  userId: z.string().uuid(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  profession: z.string().nullable(),
  specialization: z.string().nullable(),
});
export type CatalogMemberListItem = z.infer<typeof CatalogMemberListItemSchema>;

export const CatalogMemberListResponseSchema = z.object({
  items: z.array(CatalogMemberListItemSchema),
  nextCursor: z.string().uuid().nullable(),
});
export type CatalogMemberListResponse = z.infer<typeof CatalogMemberListResponseSchema>;

export const CatalogMemberDetailSchema = CatalogMemberListItemSchema.extend({
  about: z.string().nullable(),
  externalRating: z.string().nullable(),
  externalRatingUrl: z.string().nullable(),
  telegramUsername: z.string().nullable(),
  avatarFileId: z.string().uuid().nullable(),
  rating: MemberRatingSummarySchema,
  tournamentHistory: z.array(MemberTournamentHistoryItemSchema),
  games: z.array(MemberGameHistoryItemSchema),
});
export type CatalogMemberDetail = z.infer<typeof CatalogMemberDetailSchema>;

export const NotificationLinkSchema = z
  .object({
    kind: z.enum(["application", "event", "announcement"]),
    eventId: z.string().uuid().optional(),
    announcementId: z.string().uuid().optional(),
  })
  .nullable();
export type NotificationLink = z.infer<typeof NotificationLinkSchema>;

export const NotificationItemSchema = z.object({
  id: z.string().uuid(),
  template: z.string(),
  title: z.string(),
  body: z.string(),
  link: NotificationLinkSchema,
  readAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});
export type NotificationItem = z.infer<typeof NotificationItemSchema>;

export const NotificationsListResponseSchema = z.object({
  items: z.array(NotificationItemSchema),
  unreadCount: z.number().int().nonnegative(),
  nextCursor: z.string().nullable(),
});
export type NotificationsListResponse = z.infer<typeof NotificationsListResponseSchema>;

export const MarkNotificationsReadBodySchema = z.object({
  ids: z.array(z.string().uuid()).max(100).optional(),
});
export type MarkNotificationsReadBody = z.infer<typeof MarkNotificationsReadBodySchema>;

export const MarkNotificationsReadResponseSchema = z.object({
  marked: z.number().int().nonnegative(),
});
export type MarkNotificationsReadResponse = z.infer<
  typeof MarkNotificationsReadResponseSchema
>;

export const AcceptConsentBodySchema = z.object({
  document: z.enum(["privacy_policy", "membership_consent", "lead_consent"]),
  version: z.string().min(1),
});

export type AcceptConsentBody = z.infer<typeof AcceptConsentBodySchema>;

export const MiniAppAuthBodySchema = z.object({
  initData: z.string().min(1).max(4096),
});

export type MiniAppAuthBody = z.infer<typeof MiniAppAuthBodySchema>;

/** Bot `/start` signed link exchange when Mini App initData is missing (spec 0052). */
export const BotHandoffAuthBodySchema = z.object({
  token: z.string().min(10).max(512),
});
export type BotHandoffAuthBody = z.infer<typeof BotHandoffAuthBodySchema>;

export const MiniAppAuthResponseSchema = z.object({
  userId: z.string().uuid(),
  base: z.enum([
    "anonymous",
    "blocked",
    "restricted_visitor",
    "visitor",
    "candidate",
    "member",
  ]),
  startParam: z.string().optional(),
});

export type MiniAppAuthResponse = z.infer<typeof MiniAppAuthResponseSchema>;

export const TelegramLoginBodySchema = z.object({
  id: z.union([z.number(), z.string()]),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  username: z.string().optional(),
  photo_url: z.string().optional(),
  auth_date: z.union([z.number(), z.string()]),
  hash: z.string().min(1),
});

export type TelegramLoginBody = z.infer<typeof TelegramLoginBodySchema>;

/** Same shape as Mini App auth success (no startParam). */
export const TelegramLoginResponseSchema = z.object({
  userId: z.string().uuid(),
  base: z.enum([
    "anonymous",
    "blocked",
    "restricted_visitor",
    "visitor",
    "candidate",
    "member",
  ]),
});

export type TelegramLoginResponse = z.infer<typeof TelegramLoginResponseSchema>;

export const AdminLoginChallengeSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("mfa_enrollment_required"),
    enrollmentToken: z.string().min(1),
  }),
  z.object({
    status: z.literal("mfa_required"),
    mfaToken: z.string().min(1),
  }),
]);

export type AdminLoginChallenge = z.infer<typeof AdminLoginChallengeSchema>;

export const AdminPasswordLoginBodySchema = z.object({
  login: z.string().min(1).max(120),
  password: z.string().min(1).max(200),
});

export type AdminPasswordLoginBody = z.infer<typeof AdminPasswordLoginBodySchema>;

export const AdminMfaSetupStartResponseSchema = z.object({
  otpauthUrl: z.string().min(1),
  secret: z.string().min(1),
});

export type AdminMfaSetupStartResponse = z.infer<
  typeof AdminMfaSetupStartResponseSchema
>;

export const AdminMfaSetupConfirmResponseSchema = z.object({
  backupCodes: z.array(z.string()).min(1),
  mfaToken: z.string().min(1),
});

export type AdminMfaSetupConfirmResponse = z.infer<
  typeof AdminMfaSetupConfirmResponseSchema
>;

export const AdminSessionResponseSchema = z.object({
  userId: z.string().uuid(),
  roles: z.array(MeRoleSchema),
});

export type AdminSessionResponse = z.infer<typeof AdminSessionResponseSchema>;

export const InviteKindSchema = z.enum(["named", "group"]);
export type InviteKind = z.infer<typeof InviteKindSchema>;

export const InviteStatusSchema = z.enum(["active", "exhausted", "expired", "revoked"]);
export type InviteStatus = z.infer<typeof InviteStatusSchema>;

export const IssueInviteBodySchema = z.object({
  kind: InviteKindSchema,
  intendedFor: z.string().max(200).optional().nullable(),
  maxUses: z.number().int().positive().max(20).optional(),
});
export type IssueInviteBody = z.infer<typeof IssueInviteBodySchema>;

export const IssueInviteResponseSchema = z.object({
  id: z.string().uuid(),
  kind: InviteKindSchema,
  intendedFor: z.string().nullable(),
  expiresAt: z.string().datetime(),
  maxUses: z.number().int().positive(),
  status: InviteStatusSchema,
  code: z.string().min(1),
  startParam: z.string().min(1),
  appLink: z.string().min(1),
  telegramLink: z.string().nullable(),
});
export type IssueInviteResponse = z.infer<typeof IssueInviteResponseSchema>;

export const InviteListItemSchema = z.object({
  id: z.string().uuid(),
  kind: InviteKindSchema,
  intendedFor: z.string().nullable(),
  expiresAt: z.string().datetime(),
  maxUses: z.number().int().positive(),
  usedCount: z.number().int().nonnegative(),
  status: InviteStatusSchema,
  createdAt: z.string().datetime(),
});
export type InviteListItem = z.infer<typeof InviteListItemSchema>;

export const InviteListResponseSchema = z.object({
  items: z.array(InviteListItemSchema),
  nextCursor: z.string().nullable(),
});
export type InviteListResponse = z.infer<typeof InviteListResponseSchema>;

export const InviteRedemptionItemSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  redeemedAt: z.string().datetime(),
});
export type InviteRedemptionItem = z.infer<typeof InviteRedemptionItemSchema>;

export const InviteRedemptionsResponseSchema = z.object({
  items: z.array(InviteRedemptionItemSchema),
});
export type InviteRedemptionsResponse = z.infer<typeof InviteRedemptionsResponseSchema>;

export const RedeemInviteBodySchema = z.object({
  code: z.string().min(1).max(128),
});
export type RedeemInviteBody = z.infer<typeof RedeemInviteBodySchema>;

export const RedeemInviteResponseSchema = z.object({
  inviteId: z.string().uuid(),
  kind: InviteKindSchema,
  next: z.literal("application"),
});
export type RedeemInviteResponse = z.infer<typeof RedeemInviteResponseSchema>;

export const ApplicationStatusSchema = z.enum([
  "draft",
  "submitted",
  "needs_info",
  "approved",
  "rejected",
  "withdrawn",
]);
export type ApplicationStatus = z.infer<typeof ApplicationStatusSchema>;

export const CandidateDataSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  professionalCategory: z.string().trim().min(1).max(80),
  organization: z.string().trim().max(120).optional(),
  about: z.string().trim().min(1).max(2000),
  contact: z.string().trim().min(1).max(120),
});
export type CandidateData = z.infer<typeof CandidateDataSchema>;

export const PatchApplicationBodySchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  professionalCategory: z.string().trim().min(1).max(80).optional(),
  organization: z.string().trim().max(120).nullable().optional(),
  about: z.string().trim().min(1).max(2000).optional(),
  contact: z.string().trim().min(1).max(120).optional(),
});
export type PatchApplicationBody = z.infer<typeof PatchApplicationBodySchema>;

export const ApplicationMessageSchema = z.object({
  id: z.string().uuid(),
  body: z.string(),
  createdAt: z.string().datetime(),
  authorRole: z.literal("admin"),
  authorId: z.string().uuid().optional(),
});
export type ApplicationMessage = z.infer<typeof ApplicationMessageSchema>;

export const ApplicationDetailSchema = z.object({
  id: z.string().uuid(),
  status: ApplicationStatusSchema,
  candidateData: z.record(z.string(), z.unknown()),
  decisionReason: z.string().nullable(),
  submittedAt: z.string().datetime().nullable(),
  decidedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  messages: z.array(ApplicationMessageSchema),
});
export type ApplicationDetail = z.infer<typeof ApplicationDetailSchema>;

export const ApplicationListItemSchema = z.object({
  id: z.string().uuid(),
  status: ApplicationStatusSchema,
  fullName: z.string(),
  submittedAt: z.string().datetime().nullable(),
  updatedAt: z.string().datetime(),
});
export type ApplicationListItem = z.infer<typeof ApplicationListItemSchema>;

export const ApplicationListResponseSchema = z.object({
  items: z.array(ApplicationListItemSchema),
  nextCursor: z.string().nullable(),
});
export type ApplicationListResponse = z.infer<typeof ApplicationListResponseSchema>;

export const ApplicationNeedsInfoBodySchema = z.object({
  message: z.string().trim().min(1).max(2000),
});
export type ApplicationNeedsInfoBody = z.infer<typeof ApplicationNeedsInfoBodySchema>;

export const ApplicationDecisionBodySchema = z.object({
  reason: z.string().trim().min(1).max(2000),
});
export type ApplicationDecisionBody = z.infer<typeof ApplicationDecisionBodySchema>;

export const EventParticipantPreviewSchema = z.object({
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
});
export type EventParticipantPreview = z.infer<typeof EventParticipantPreviewSchema>;

/** Shared registration status (list/home slim + full MyRegistration). Spec 0043. */
export const RegistrationStatusSchema = z.enum([
  "registered",
  "waitlisted",
  "offered",
  "offer_expired",
  "cancelled",
  "attended",
  "no_show",
]);
export type RegistrationStatus = z.infer<typeof RegistrationStatusSchema>;

export const EventListRegistrationSchema = z
  .object({
    status: RegistrationStatusSchema,
    /** Spec 0046/0048: dense rank when waitlisted; otherwise null. */
    waitlistPosition: z.number().int().positive().nullable(),
    /** Spec 0049: pending seat offer expiry when offered; otherwise null. */
    offerExpiresAt: z.string().datetime().nullable(),
  })
  .nullable();
export type EventListRegistration = z.infer<typeof EventListRegistrationSchema>;

export const EventStatusSchema = z.enum([
  "draft",
  "published",
  "registration_closed",
  "completed",
  "cancelled",
]);
export type EventStatus = z.infer<typeof EventStatusSchema>;

export const HomeNextEventSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  type: z.enum(["club_night", "tournament", "lecture", "other"]),
  status: EventStatusSchema,
  startAt: z.string().datetime(),
  cutoffAt: z.string().datetime(),
  /** Assumed: same as EventListItem so home EventCard can show seats / +N (S06·S08). */
  capacity: z.number().int().nullable(),
  registeredCount: z.number().int().nonnegative(),
  venueName: z.string().nullable(),
  regulation: z.string(),
  coverFileId: z.string().uuid().nullable(),
  participantsPreview: z.array(EventParticipantPreviewSchema),
  hostName: z.string().nullable(),
  myRegistration: EventListRegistrationSchema,
});
export type HomeNextEvent = z.infer<typeof HomeNextEventSchema>;

export const AnnouncementHomeItemSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  publishedAt: z.string().datetime(),
  bodyPreview: z.string(),
});
export type AnnouncementHomeItem = z.infer<typeof AnnouncementHomeItemSchema>;

export const HomeResponseSchema = z.object({
  displayName: z.string(),
  membershipNumber: z.string(),
  membershipStatus: z.enum(["active", "suspended", "terminated"]),
  honorary: z.boolean(),
  sections: z.object({
    /** Spec 0044: up to HOME_UPCOMING_LIMIT nearest published events. */
    upcomingEvents: z.array(HomeNextEventSchema),
    myRating: MemberRatingSummarySchema.nullable(),
    recentResults: HomeRecentResultsSchema.nullable(),
    announcements: z.array(AnnouncementHomeItemSchema),
  }),
});
export type HomeResponse = z.infer<typeof HomeResponseSchema>;

export const AnnouncementStatusSchema = z.enum(["draft", "published", "unpublished"]);
export type AnnouncementStatus = z.infer<typeof AnnouncementStatusSchema>;

export const AnnouncementBodySchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(8000),
  imageFileId: z.string().uuid().nullable().optional(),
});
export type AnnouncementBody = z.infer<typeof AnnouncementBodySchema>;

export const AnnouncementDetailSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  body: z.string(),
  imageFileId: z.string().uuid().nullable(),
  status: AnnouncementStatusSchema,
  publishedAt: z.string().datetime().nullable(),
  unpublishedAt: z.string().datetime().nullable(),
  authorId: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type AnnouncementDetail = z.infer<typeof AnnouncementDetailSchema>;

export const AnnouncementListItemSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  bodyPreview: z.string(),
  imageFileId: z.string().uuid().nullable(),
  publishedAt: z.string().datetime(),
});
export type AnnouncementListItem = z.infer<typeof AnnouncementListItemSchema>;

/** Published announcement as returned to members (GET /v1/announcements/:id). */
export const AnnouncementMemberDetailSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  body: z.string(),
  bodyPreview: z.string(),
  imageFileId: z.string().uuid().nullable(),
  publishedAt: z.string().datetime(),
});
export type AnnouncementMemberDetail = z.infer<typeof AnnouncementMemberDetailSchema>;

export const AnnouncementListResponseSchema = z.object({
  items: z.array(AnnouncementListItemSchema),
  nextCursor: z.string().nullable(),
});
export type AnnouncementListResponse = z.infer<typeof AnnouncementListResponseSchema>;

export const AdminAnnouncementListResponseSchema = z.object({
  items: z.array(AnnouncementDetailSchema),
  nextCursor: z.string().nullable(),
});
export type AdminAnnouncementListResponse = z.infer<
  typeof AdminAnnouncementListResponseSchema
>;

export const PublishAnnouncementBodySchema = z.object({
  notify: z.boolean().optional(),
});
export type PublishAnnouncementBody = z.infer<typeof PublishAnnouncementBodySchema>;

export const MessageTemplateItemSchema = z.object({
  key: z.string(),
  body: z.string(),
  defaultBody: z.string(),
  allowedPlaceholders: z.array(z.string()),
  wired: z.boolean(),
  updatedAt: z.string().datetime().nullable(),
});
export type MessageTemplateItem = z.infer<typeof MessageTemplateItemSchema>;

export const MessageTemplateListResponseSchema = z.object({
  items: z.array(MessageTemplateItemSchema),
});
export type MessageTemplateListResponse = z.infer<
  typeof MessageTemplateListResponseSchema
>;

export const PatchMessageTemplateBodySchema = z.object({
  body: z.string().trim().min(1).max(4000),
});
export type PatchMessageTemplateBody = z.infer<typeof PatchMessageTemplateBodySchema>;

export const BroadcastReasonSchema = z.enum([
  "club_notice",
  "event_reminder_extra",
  "safety",
  "other",
]);
export type BroadcastReason = z.infer<typeof BroadcastReasonSchema>;

export const BroadcastBodySchema = z.object({
  reason: BroadcastReasonSchema,
  note: z.string().trim().min(1).max(500),
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(8000),
});
export type BroadcastBody = z.infer<typeof BroadcastBodySchema>;

export const BroadcastPreviewResponseSchema = z.object({
  recipientEstimate: z.number().int().nonnegative(),
});
export type BroadcastPreviewResponse = z.infer<typeof BroadcastPreviewResponseSchema>;

export const BroadcastSendResponseSchema = z.object({
  id: z.string().uuid(),
  recipientEstimate: z.number().int().nonnegative(),
});
export type BroadcastSendResponse = z.infer<typeof BroadcastSendResponseSchema>;

export const MemberListItemSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  number: z.string(),
  status: z.enum(["active", "suspended", "terminated"]),
  type: z.enum(["regular", "honorary_only"]),
  honorary: z.boolean(),
  startDate: z.string(),
  endDate: z.string().nullable(),
  displayName: z.string().nullable(),
});
export type MemberListItem = z.infer<typeof MemberListItemSchema>;

export const MemberListResponseSchema = z.object({
  items: z.array(MemberListItemSchema),
  nextCursor: z.string().nullable(),
});
export type MemberListResponse = z.infer<typeof MemberListResponseSchema>;

export const MemberDetailSchema = MemberListItemSchema.extend({
  adminNote: z.string().nullable(),
});
export type MemberDetail = z.infer<typeof MemberDetailSchema>;

export const PatchMemberNoteBodySchema = z.object({
  adminNote: z.string().trim().max(2000).nullable(),
});
export type PatchMemberNoteBody = z.infer<typeof PatchMemberNoteBodySchema>;

export const MembershipStatusActionBodySchema = z.object({
  reason: z.string().trim().min(3).max(1000),
});
export type MembershipStatusActionBody = z.infer<
  typeof MembershipStatusActionBodySchema
>;

export const LeadContactKindSchema = z.enum(["telegram", "phone"]);
export type LeadContactKind = z.infer<typeof LeadContactKindSchema>;

export const LeadStatusSchema = z.enum([
  "new",
  "contacted",
  "invited",
  "declined",
  "spam",
]);
export type LeadStatus = z.infer<typeof LeadStatusSchema>;

export const LeadChessLevelSchema = z.enum(["learning", "amateur", "tournament"]);
export type LeadChessLevel = z.infer<typeof LeadChessLevelSchema>;

export const PublicLeadBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  contactKind: LeadContactKindSchema,
  contactValue: z.string().trim().min(1).max(120),
  practiceArea: z.string().trim().max(120).optional(),
  chessLevel: LeadChessLevelSchema.optional(),
  comment: z.string().trim().max(500).optional(),
  consent: z.literal(true),
  consentVersion: z.string().min(1).max(32),
  captchaToken: z.string().min(1).max(4096).optional(),
  /** Honeypot: must be empty or omitted. */
  website: z.string().max(0).optional(),
  utm: z
    .object({
      source: z.string().max(80).optional(),
      medium: z.string().max(80).optional(),
      campaign: z.string().max(80).optional(),
      content: z.string().max(80).optional(),
      term: z.string().max(80).optional(),
    })
    .optional(),
});
export type PublicLeadBody = z.infer<typeof PublicLeadBodySchema>;

export const PublicLeadResponseSchema = z.object({
  ok: z.literal(true),
});
export type PublicLeadResponse = z.infer<typeof PublicLeadResponseSchema>;

export const LeadListItemSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  contactKind: LeadContactKindSchema,
  contactValue: z.string(),
  status: LeadStatusSchema,
  createdAt: z.string().datetime(),
  statusChangedAt: z.string().datetime(),
});
export type LeadListItem = z.infer<typeof LeadListItemSchema>;

export const LeadListResponseSchema = z.object({
  items: z.array(LeadListItemSchema),
  nextCursor: z.string().nullable(),
});
export type LeadListResponse = z.infer<typeof LeadListResponseSchema>;

export const LeadDetailSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  contactKind: LeadContactKindSchema,
  contactValue: z.string(),
  practiceArea: z.string().nullable(),
  chessLevel: z.string().nullable(),
  comment: z.string().nullable(),
  consentVersion: z.string(),
  source: z.enum(["site_form", "manual", "other"]),
  utm: z.record(z.string(), z.unknown()),
  status: LeadStatusSchema,
  adminNote: z.string().nullable(),
  inviteId: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
  statusChangedAt: z.string().datetime(),
});
export type LeadDetail = z.infer<typeof LeadDetailSchema>;

export const PatchLeadBodySchema = z.object({
  status: LeadStatusSchema.optional(),
  adminNote: z.string().trim().max(2000).nullable().optional(),
});
export type PatchLeadBody = z.infer<typeof PatchLeadBodySchema>;

export const LeadInviteResponseSchema = z.object({
  lead: LeadDetailSchema,
  invite: IssueInviteResponseSchema,
});
export type LeadInviteResponse = z.infer<typeof LeadInviteResponseSchema>;

export const FileKindSchema = z.enum(["avatar", "venue"]);
export type FileKind = z.infer<typeof FileKindSchema>;

export const UploadFileBodySchema = z.object({
  kind: FileKindSchema,
  mime: z.enum(["image/jpeg", "image/png", "image/webp"]),
  contentBase64: z.string().min(1).max(7_000_000),
});
export type UploadFileBody = z.infer<typeof UploadFileBodySchema>;

export const FileResponseSchema = z.object({
  id: z.string().uuid(),
  kind: FileKindSchema,
  mime: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
});
export type FileResponse = z.infer<typeof FileResponseSchema>;

export const FileUrlResponseSchema = z.object({
  url: z.string().min(1),
  expiresAt: z.string().datetime(),
});
export type FileUrlResponse = z.infer<typeof FileUrlResponseSchema>;

export const VenueBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  address: z.string().trim().min(1).max(300),
  metro: z
    .union([z.string().trim().max(80), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  mapUrl: z
    .union([z.string().url().max(500), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  coverFileId: z.string().uuid().nullable().optional(),
});
export type VenueBody = z.infer<typeof VenueBodySchema>;

export const VenueDetailSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  address: z.string(),
  metro: z.string().nullable(),
  mapUrl: z.string().nullable(),
  coverFileId: z.string().uuid().nullable(),
  archivedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});
export type VenueDetail = z.infer<typeof VenueDetailSchema>;

export const VenueListResponseSchema = z.object({
  items: z.array(VenueDetailSchema),
});
export type VenueListResponse = z.infer<typeof VenueListResponseSchema>;

export const EventTypeSchema = z.enum(["club_night", "tournament", "lecture", "other"]);
export type EventType = z.infer<typeof EventTypeSchema>;

export const TournamentSystemSchema = z.enum(["swiss", "round_robin", "free_play"]);
export type TournamentSystem = z.infer<typeof TournamentSystemSchema>;

export const TournamentRatingPolicySchema = z.enum(["rated", "unrated"]);
export type TournamentRatingPolicy = z.infer<typeof TournamentRatingPolicySchema>;

export const EventTournamentBodySchema = z.object({
  system: TournamentSystemSchema,
  timeControl: z.string().trim().min(1).max(80),
  rounds: z.number().int().min(0).max(50),
  ratingPolicy: TournamentRatingPolicySchema,
});
export type EventTournamentBody = z.infer<typeof EventTournamentBodySchema>;

export const CreateEventBodySchema = z
  .object({
    type: EventTypeSchema,
    title: z.string().trim().min(1).max(200).optional(),
    venueId: z.string().uuid(),
    coverFileId: z.string().uuid().nullable().optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    startAt: z.string().datetime(),
    cutoffAt: z.string().datetime().optional(),
    capacity: z.number().int().positive().nullable().optional(),
    freePlayAfter: z.boolean().optional(),
    privacyPolicyAck: z.literal(true),
    tournament: EventTournamentBodySchema.optional(),
  })
  .superRefine((v, ctx) => {
    if (v.type === "tournament" && !v.tournament) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "tournament_required",
        path: ["tournament"],
      });
    }
  });
export type CreateEventBody = z.infer<typeof CreateEventBodySchema>;

export const PatchEventBodySchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  venueId: z.string().uuid().optional(),
  coverFileId: z.string().uuid().nullable().optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  startAt: z.string().datetime().optional(),
  cutoffAt: z.string().datetime().optional(),
  capacity: z.number().int().positive().nullable().optional(),
  freePlayAfter: z.boolean().optional(),
  tournament: EventTournamentBodySchema.optional(),
});
export type PatchEventBody = z.infer<typeof PatchEventBodySchema>;

export const CancelEventBodySchema = z.object({
  reason: z.string().trim().min(1).max(2000),
});
export type CancelEventBody = z.infer<typeof CancelEventBodySchema>;

export const EventTournamentDetailSchema = z.object({
  system: TournamentSystemSchema,
  timeControl: z.string(),
  rounds: z.number().int(),
  ratingPolicy: TournamentRatingPolicySchema,
});
export type EventTournamentDetail = z.infer<typeof EventTournamentDetailSchema>;

export const EventVenueSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  address: z.string(),
  metro: z.string().nullable(),
  mapUrl: z.string().nullable(),
  coverFileId: z.string().uuid().nullable(),
});
export type EventVenueSummary = z.infer<typeof EventVenueSummarySchema>;

/** Top podium row for past list cards (catalog-masked names). Spec 0050. */
export const EventResultsTopRowSchema = z.object({
  place: z.number().int().positive(),
  displayName: z.string(),
  points: z.number(),
});
export type EventResultsTopRow = z.infer<typeof EventResultsTopRowSchema>;

export const EventListItemSchema = z.object({
  id: z.string().uuid(),
  type: EventTypeSchema,
  title: z.string(),
  status: EventStatusSchema,
  startAt: z.string().datetime(),
  cutoffAt: z.string().datetime(),
  capacity: z.number().int().nullable(),
  registeredCount: z.number().int().nonnegative(),
  freePlayAfter: z.boolean(),
  venueName: z.string().nullable(),
  regulation: z.string(),
  cancelReason: z.string().nullable(),
  coverFileId: z.string().uuid().nullable(),
  participantsPreview: z.array(EventParticipantPreviewSchema),
  hostName: z.string().nullable(),
  myRegistration: EventListRegistrationSchema,
  /** Up to 3 podium rows when standings published; else []. Spec 0050. */
  resultsTop: z.array(EventResultsTopRowSchema).max(3),
});
export type EventListItem = z.infer<typeof EventListItemSchema>;

export const EventListResponseSchema = z.object({
  items: z.array(EventListItemSchema),
});
export type EventListResponse = z.infer<typeof EventListResponseSchema>;

export const MyRegistrationSchema = z.object({
  id: z.string().uuid(),
  status: RegistrationStatusSchema,
  waitlistPosition: z.number().int().positive().nullable().optional(),
  offerId: z.string().uuid().nullable().optional(),
  offerExpiresAt: z.string().datetime().nullable().optional(),
  checkedInAt: z.string().datetime().nullable().optional(),
  createdAt: z.string().datetime(),
});
export type MyRegistration = z.infer<typeof MyRegistrationSchema>;

export const EventOrganizerPublicSchema = z.object({
  displayName: z.string(),
});
export type EventOrganizerPublic = z.infer<typeof EventOrganizerPublicSchema>;

export const EventNoShowSchema = z.object({
  displayName: z.string(),
  /** Catalog-visible avatar; null when hidden or missing. Assumed S09 parity. */
  avatarUrl: z.string().nullable().optional(),
  /** LCC rating when known; still shown for catalog-hidden members (like standings). */
  rating: z.number().int().nullable().optional(),
  /** Q04 provisional / «новичок» until enough rated games. */
  provisional: z.boolean().optional(),
});
export type EventNoShow = z.infer<typeof EventNoShowSchema>;

export const EventCompletionSummarySchema = z.object({
  attendedCount: z.number().int().nonnegative(),
  noShowCount: z.number().int().nonnegative(),
});
export type EventCompletionSummary = z.infer<typeof EventCompletionSummarySchema>;

export const EventDetailSchema = EventListItemSchema.extend({
  description: z.string().nullable(),
  venue: EventVenueSummarySchema.nullable(),
  tournament: EventTournamentDetailSchema.nullable(),
  myRegistration: MyRegistrationSchema.nullable(),
  participantsPreview: z.array(EventParticipantPreviewSchema),
  organizers: z.array(EventOrganizerPublicSchema),
  noShows: z.array(EventNoShowSchema),
  completionSummary: EventCompletionSummarySchema.nullable(),
  createdAt: z.string().datetime(),
});
export type EventDetail = z.infer<typeof EventDetailSchema>;

export const RegistrationResponseSchema = MyRegistrationSchema.extend({
  eventId: z.string().uuid(),
});
export type RegistrationResponse = z.infer<typeof RegistrationResponseSchema>;

export const MyEventItemSchema = z.object({
  event: EventListItemSchema,
  registration: z.object({
    id: z.string().uuid(),
    status: MyRegistrationSchema.shape.status,
    waitlistPosition: z.number().int().positive().nullable(),
    checkedInAt: z.string().datetime().nullable(),
    createdAt: z.string().datetime(),
  }),
});
export type MyEventItem = z.infer<typeof MyEventItemSchema>;

export const MyEventsResponseSchema = z.object({
  items: z.array(MyEventItemSchema),
});
export type MyEventsResponse = z.infer<typeof MyEventsResponseSchema>;

export const EventParticipantSchema = z.object({
  registrationId: z.string().uuid(),
  memberId: z.string().uuid(),
  userId: z.string().uuid(),
  membershipNumber: z.string(),
  displayName: z.string(),
  status: MyRegistrationSchema.shape.status,
  waitlistPosition: z.number().int().positive().nullable(),
  checkedInAt: z.string().datetime().nullable(),
});
export type EventParticipant = z.infer<typeof EventParticipantSchema>;

export const GameResultSchema = z.enum([
  "white_win",
  "black_win",
  "draw",
  "forfeit_white",
  "forfeit_black",
  "bye",
]);
export type GameResult = z.infer<typeof GameResultSchema>;

export const TournamentStatusSchema = z.enum([
  "draft",
  "submitted",
  "published",
  "corrected",
]);
export type TournamentStatus = z.infer<typeof TournamentStatusSchema>;

export const TournamentStandingRowSchema = z.object({
  memberId: z.string().uuid(),
  points: z.number(),
  wins: z.number().int(),
  draws: z.number().int(),
  losses: z.number().int(),
  tiebreakScores: z.array(z.number()),
  place: z.number().int().positive(),
  displayName: z.string().optional(),
  membershipNumber: z.string().optional(),
  /** LCC current rating when known (spec 0051). */
  rating: z.number().int().optional().nullable(),
  /** Catalog-visible avatar URL; null when hidden or missing (spec 0051). */
  avatarUrl: z.string().nullable().optional(),
  /** Delta from this tournament's latest rating run (spec 0053). */
  ratingDelta: z.number().int().optional().nullable(),
  /** Rating before this tournament's latest run (ledger oldRating; spec 0062). */
  preEventRating: z.number().int().optional().nullable(),
});
export type TournamentStandingRow = z.infer<typeof TournamentStandingRowSchema>;

export const TournamentGameRowSchema = z.object({
  id: z.string().uuid(),
  lineageId: z.string().uuid(),
  version: z.number().int(),
  roundNo: z.number().int().nullable(),
  boardNo: z.number().int().nullable(),
  whiteMemberId: z.string().uuid().nullable(),
  blackMemberId: z.string().uuid().nullable(),
  result: GameResultSchema,
  isRated: z.boolean(),
});
export type TournamentGameRow = z.infer<typeof TournamentGameRowSchema>;

export const TournamentAdminDetailSchema = z.object({
  eventId: z.string().uuid(),
  freePlayAfter: z.boolean(),
  tournament: z.object({
    id: z.string().uuid(),
    system: TournamentSystemSchema,
    timeControl: z.string(),
    rounds: z.number().int(),
    ratingPolicy: TournamentRatingPolicySchema,
    status: TournamentStatusSchema,
    tiebreaks: z.array(z.string()),
    publishedAt: z.string().datetime().nullable(),
  }),
  games: z.array(TournamentGameRowSchema).optional(),
  standings: z.array(TournamentStandingRowSchema),
});
export type TournamentAdminDetail = z.infer<typeof TournamentAdminDetailSchema>;

export const EveningStatsSchema = z.object({
  played: z.number().int().nonnegative(),
  firstTimers: z.number().int().nonnegative(),
  games: z.number().int().nonnegative(),
  whitePoints: z.number().nonnegative(),
  blackPoints: z.number().nonnegative(),
});
export type EveningStats = z.infer<typeof EveningStatsSchema>;

export const TournamentStandingsResponseSchema = z.object({
  eventId: z.string().uuid(),
  tournamentId: z.string().uuid(),
  system: TournamentSystemSchema,
  status: TournamentStatusSchema,
  standings: z.array(TournamentStandingRowSchema),
  eveningStats: EveningStatsSchema,
});
export type TournamentStandingsResponse = z.infer<
  typeof TournamentStandingsResponseSchema
>;

export const PutTournamentGamesBodySchema = z.object({
  games: z.array(
    z.object({
      roundNo: z.number().int().nullable(),
      boardNo: z.number().int().nullable().optional(),
      whiteMemberId: z.string().uuid().nullable(),
      blackMemberId: z.string().uuid().nullable(),
      result: GameResultSchema,
    }),
  ),
});
export type PutTournamentGamesBody = z.infer<typeof PutTournamentGamesBodySchema>;

export const RatingLedgerEntrySchema = z.object({
  id: z.string().uuid(),
  memberId: z.string().uuid().nullable(),
  tournamentId: z.string().uuid(),
  calculationRunId: z.string().uuid(),
  oldRating: z.number().int(),
  delta: z.number().int(),
  newRating: z.number().int(),
  calculatedAt: z.string().datetime(),
  formulaVersion: z.string(),
});
export type RatingLedgerEntry = z.infer<typeof RatingLedgerEntrySchema>;

export const RatingLedgerResponseSchema = z.object({
  items: z.array(RatingLedgerEntrySchema),
});
export type RatingLedgerResponse = z.infer<typeof RatingLedgerResponseSchema>;

export const RatingRecalculateBodySchema = z.object({
  tournamentId: z.string().uuid(),
});
export type RatingRecalculateBody = z.infer<typeof RatingRecalculateBodySchema>;

export const RatingRecalculateResponseSchema = z.object({
  ok: z.literal(true),
  tournamentId: z.string().uuid(),
});
export type RatingRecalculateResponse = z.infer<typeof RatingRecalculateResponseSchema>;

export const ImportTournamentCsvBodySchema = z.object({
  csv: z.string().min(1).max(500_000),
});
export type ImportTournamentCsvBody = z.infer<typeof ImportTournamentCsvBodySchema>;

export const EventParticipantsResponseSchema = z.object({
  items: z.array(EventParticipantSchema),
  capacity: z.number().int().nullable(),
  registeredCount: z.number().int().nonnegative(),
});
export type EventParticipantsResponse = z.infer<typeof EventParticipantsResponseSchema>;

export const PromoteRegistrationBodySchema = z.object({
  reason: z.string().trim().max(500).optional(),
});
export type PromoteRegistrationBody = z.infer<typeof PromoteRegistrationBodySchema>;

export const CheckinBodySchema = z
  .object({
    membershipNumber: z.string().min(1).max(32).optional(),
    registrationId: z.string().uuid().optional(),
  })
  .refine((v) => Boolean(v.membershipNumber || v.registrationId), {
    message: "membershipNumber or registrationId required",
  });
export type CheckinBody = z.infer<typeof CheckinBodySchema>;

export const MembershipCardSchema = z.object({
  displayName: z.string(),
  membershipNumber: z.string(),
  membershipStatus: z.enum(["active", "suspended", "terminated"]),
  honorary: z.boolean(),
  qrToken: z.string().min(1),
  expiresAt: z.string().datetime(),
  ttlSeconds: z.number().int().positive(),
});
export type MembershipCard = z.infer<typeof MembershipCardSchema>;

export const CheckinVerifyBodySchema = z.object({
  eventId: z.string().uuid(),
  token: z.string().min(1).max(2000),
});
export type CheckinVerifyBody = z.infer<typeof CheckinVerifyBodySchema>;

export const CheckinVerifyResponseSchema = z.object({
  outcome: z.enum(["admitted", "already_checked_in", "not_registered", "suspended"]),
  displayName: z.string().nullable(),
  membershipNumber: z.string().nullable(),
});
export type CheckinVerifyResponse = z.infer<typeof CheckinVerifyResponseSchema>;

export const OnsiteRegisterBodySchema = z.object({
  membershipNumber: z.string().min(1).max(32),
});
export type OnsiteRegisterBody = z.infer<typeof OnsiteRegisterBodySchema>;

export const AssignEventOrganizerBodySchema = z.object({
  userId: z.string().uuid(),
});
export type AssignEventOrganizerBody = z.infer<typeof AssignEventOrganizerBodySchema>;

export const EventOrganizerSchema = z.object({
  userId: z.string().uuid(),
  roleId: z.string().uuid(),
  grantedAt: z.string().datetime(),
});
export type EventOrganizer = z.infer<typeof EventOrganizerSchema>;

export const EventOrganizersResponseSchema = z.object({
  items: z.array(EventOrganizerSchema),
});
export type EventOrganizersResponse = z.infer<typeof EventOrganizersResponseSchema>;

export const AdminDashboardActionKindSchema = z.enum([
  "application_stale",
  "lead_new",
  "tournament_awaiting_publish",
  "tournament_awaiting_submit",
]);
export type AdminDashboardActionKind = z.infer<typeof AdminDashboardActionKindSchema>;

export const AdminDashboardActionSchema = z.object({
  kind: AdminDashboardActionKindSchema,
  id: z.string().uuid(),
  eventId: z.string().uuid().nullable(),
  title: z.string(),
  createdAt: z.string().datetime(),
  hrefHint: z.string(),
  severity: z.enum(["warning", "info"]),
});
export type AdminDashboardAction = z.infer<typeof AdminDashboardActionSchema>;

export const AdminDashboardKpisSchema = z.object({
  activeMembers: z.number().int().nonnegative(),
  applicationsInReview: z.number().int().nonnegative(),
  upcomingEvents: z.number().int().nonnegative(),
  openRegistrations: z.number().int().nonnegative(),
  actionQueueSize: z.number().int().nonnegative(),
});
export type AdminDashboardKpis = z.infer<typeof AdminDashboardKpisSchema>;

export const AdminDashboardUpcomingSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  startAt: z.string().datetime(),
  registeredCount: z.number().int().nonnegative(),
  capacity: z.number().int().positive().nullable(),
});
export type AdminDashboardUpcoming = z.infer<typeof AdminDashboardUpcomingSchema>;

export const AdminDashboardResponseSchema = z.object({
  kpis: AdminDashboardKpisSchema.nullable(),
  actionQueueSize: z.number().int().nonnegative(),
  actions: z.array(AdminDashboardActionSchema),
  upcomingEvents: z.array(AdminDashboardUpcomingSchema),
});
export type AdminDashboardResponse = z.infer<typeof AdminDashboardResponseSchema>;

export const AuditLogItemSchema = z.object({
  id: z.string().uuid(),
  actorId: z.string().uuid().nullable(),
  /** Display name or LCC number when known (spec 0079 AC-1). */
  actorLabel: z.string().nullable(),
  action: z.string(),
  entityType: z.string(),
  entityId: z.string().nullable(),
  reason: z.string().nullable(),
  createdAt: z.string().datetime(),
  metadata: z.record(z.string(), z.unknown()).nullable(),
});
export type AuditLogItem = z.infer<typeof AuditLogItemSchema>;

export const AuditLogListResponseSchema = z.object({
  items: z.array(AuditLogItemSchema),
  nextCursor: z.string().nullable(),
});
export type AuditLogListResponse = z.infer<typeof AuditLogListResponseSchema>;

export const AdminRoleItemSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  displayName: z.string(),
  role: z.enum(["admin", "superadmin"]),
  grantedAt: z.string().datetime(),
  grantedBy: z.string().uuid().nullable(),
  grantedByDisplayName: z.string(),
});
export type AdminRoleItem = z.infer<typeof AdminRoleItemSchema>;

export const AdminRoleListResponseSchema = z.object({
  items: z.array(AdminRoleItemSchema),
});
export type AdminRoleListResponse = z.infer<typeof AdminRoleListResponseSchema>;

export const AssignAdminRoleBodySchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["admin", "superadmin"]),
});
export type AssignAdminRoleBody = z.infer<typeof AssignAdminRoleBodySchema>;

export const BusinessRuleItemSchema = z.object({
  code: z.string(),
  value: z.unknown(),
  updatedAt: z.string().datetime(),
  updatedBy: z.string().uuid().nullable(),
});
export type BusinessRuleItem = z.infer<typeof BusinessRuleItemSchema>;

export const BusinessRuleListResponseSchema = z.object({
  items: z.array(BusinessRuleItemSchema),
});
export type BusinessRuleListResponse = z.infer<typeof BusinessRuleListResponseSchema>;

export const PatchBusinessRuleBodySchema = z.object({
  value: z.unknown(),
});
export type PatchBusinessRuleBody = z.infer<typeof PatchBusinessRuleBodySchema>;

export const ErasureRequestStatusSchema = z.enum([
  "requested",
  "in_progress",
  "done",
  "rejected",
]);
export type ErasureRequestStatus = z.infer<typeof ErasureRequestStatusSchema>;

export const ErasureRequestItemSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  displayName: z.string(),
  membershipNumber: z.string().nullable(),
  status: ErasureRequestStatusSchema,
  requestedAt: z.string().datetime(),
  dueAt: z.string().datetime(),
  rejectReason: z.string().nullable(),
});
export type ErasureRequestItem = z.infer<typeof ErasureRequestItemSchema>;

export const ErasureRequestListResponseSchema = z.object({
  items: z.array(ErasureRequestItemSchema),
});
export type ErasureRequestListResponse = z.infer<
  typeof ErasureRequestListResponseSchema
>;

export const PatchErasureRequestBodySchema = z.object({
  status: z.enum(["in_progress", "done", "rejected"]),
  rejectReason: z.string().min(1).optional(),
});
export type PatchErasureRequestBody = z.infer<typeof PatchErasureRequestBodySchema>;
