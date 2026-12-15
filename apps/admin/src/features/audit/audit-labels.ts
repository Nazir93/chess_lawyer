import { t, type MessageKey } from "@lcc/i18n";

const ACTION_KEYS: Record<string, MessageKey> = {
  ROLE_ASSIGN: "admin.auditAction.ROLE_ASSIGN",
  ROLE_REVOKE: "admin.auditAction.ROLE_REVOKE",
  SETTINGS_UPDATE: "admin.auditAction.SETTINGS_UPDATE",
  MEMBER_EXPORT: "admin.auditAction.MEMBER_EXPORT",
  ERASURE_STATUS: "admin.auditAction.ERASURE_STATUS",
  ERASURE_REQUEST: "admin.auditAction.ERASURE_REQUEST",
  MEMBERSHIP_SUSPEND: "admin.auditAction.MEMBERSHIP_SUSPEND",
  MEMBERSHIP_TERMINATE: "admin.auditAction.MEMBERSHIP_TERMINATE",
  MEMBERSHIP_RESTORE: "admin.auditAction.MEMBERSHIP_RESTORE",
  ADMIN_SIGN_IN: "admin.auditAction.ADMIN_SIGN_IN",
  ADMIN_SIGN_OUT: "admin.auditAction.ADMIN_SIGN_OUT",
  AUDIT_READ: "admin.auditAction.AUDIT_READ",
  ADMIN_MFA_ENROLL: "admin.auditAction.ADMIN_MFA_ENROLL",
  ADMIN_MFA_FAIL: "admin.auditAction.ADMIN_MFA_FAIL",
  INVITE_ISSUE: "admin.auditAction.INVITE_ISSUE",
  INVITE_REVOKE: "admin.auditAction.INVITE_REVOKE",
  EVENT_CREATE: "admin.auditAction.EVENT_CREATE",
  EVENT_UPDATE: "admin.auditAction.EVENT_UPDATE",
  EVENT_PUBLISH: "admin.auditAction.EVENT_PUBLISH",
  EVENT_CANCEL: "admin.auditAction.EVENT_CANCEL",
  CHECKIN: "admin.auditAction.CHECKIN",
  BROADCAST_SEND: "admin.auditAction.BROADCAST_SEND",
  VENUE_UPDATE: "admin.auditAction.VENUE_UPDATE",
  VENUE_CREATE: "admin.auditAction.VENUE_CREATE",
  APPLICATION_APPROVE: "admin.auditAction.APPLICATION_APPROVE",
  APPLICATION_REJECT: "admin.auditAction.APPLICATION_REJECT",
  LEAD_INVITE: "admin.auditAction.LEAD_INVITE",
  RATING_RECALCULATE: "admin.auditAction.RATING_RECALCULATE",
  TOURNAMENT_PUBLISH: "admin.auditAction.TOURNAMENT_PUBLISH",
  FILE_UPLOAD: "admin.auditAction.FILE_UPLOAD",
  FILE_DELETE: "admin.auditAction.FILE_DELETE",
  ANNOUNCEMENT_PUBLISH: "admin.auditAction.ANNOUNCEMENT_PUBLISH",
  ANNOUNCEMENT_UNPUBLISH: "admin.auditAction.ANNOUNCEMENT_UNPUBLISH",
  ANNOUNCEMENT_UPDATE: "admin.auditAction.ANNOUNCEMENT_UPDATE",
  MESSAGE_TEMPLATE_UPDATE: "admin.auditAction.MESSAGE_TEMPLATE_UPDATE",
  EVENT_COMPLETE: "admin.auditAction.EVENT_COMPLETE",
  EVENT_ANNOUNCE: "admin.auditAction.EVENT_ANNOUNCE",
  REGISTRATION_CREATE: "admin.auditAction.REGISTRATION_CREATE",
  REGISTRATION_CANCEL: "admin.auditAction.REGISTRATION_CANCEL",
  ONSITE_REGISTER: "admin.auditAction.ONSITE_REGISTER",
  TOURNAMENT_SUBMIT: "admin.auditAction.TOURNAMENT_SUBMIT",
  LEAD_CREATE: "admin.auditAction.LEAD_CREATE",
  LEAD_STATUS: "admin.auditAction.LEAD_STATUS",
  VENUE_ARCHIVE: "admin.auditAction.VENUE_ARCHIVE",
};

export function auditActionLabel(action: string): string {
  const key = ACTION_KEYS[action];
  return key ? t(key) : action;
}

export function erasureStatusLabel(status: string): string {
  switch (status) {
    case "requested":
      return t("admin.auditErasureStatusPending");
    case "in_progress":
      return t("admin.auditErasureStatusInProgress");
    case "done":
      return t("admin.auditErasureStatusDone");
    case "rejected":
      return t("admin.auditErasureStatusRejected");
    default:
      return status;
  }
}
