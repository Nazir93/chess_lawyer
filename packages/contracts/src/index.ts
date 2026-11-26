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
  roles: z.array(MeRoleSchema),
  capabilities: z.array(z.string()),
});

export type MeResponse = z.infer<typeof MeResponseSchema>;

export const AcceptConsentBodySchema = z.object({
  document: z.enum(["privacy_policy", "membership_consent", "lead_consent"]),
  version: z.string().min(1),
});

export type AcceptConsentBody = z.infer<typeof AcceptConsentBodySchema>;

export const MiniAppAuthBodySchema = z.object({
  initData: z.string().min(1).max(4096),
});

export type MiniAppAuthBody = z.infer<typeof MiniAppAuthBodySchema>;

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
