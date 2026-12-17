import type {
  CatalogMemberDetail,
  MemberDetail,
  MemberListResponse,
} from "@lcc/contracts";
import { adminJsonFetch } from "../../lib/api.js";
import { collectActiveMemberPages } from "./page-active-members.js";

export function listMembers(opts?: {
  cursor?: string | null;
  status?: "active" | "suspended" | "terminated" | "";
  limit?: number;
}) {
  const q = new URLSearchParams();
  if (opts?.cursor) q.set("cursor", opts.cursor);
  if (opts?.status) q.set("status", opts.status);
  if (opts?.limit) q.set("limit", String(opts.limit));
  const qs = q.toString();
  return adminJsonFetch<MemberListResponse>(`/v1/admin/members${qs ? `?${qs}` : ""}`);
}

/** Pages through active members so pickers are not stuck on the first 20 (AC-5). */
export async function listAllActiveMembers() {
  return collectActiveMemberPages((opts) =>
    listMembers({ status: "active", cursor: opts.cursor, limit: opts.limit }),
  );
}

export function getMember(id: string) {
  return adminJsonFetch<MemberDetail>(`/v1/admin/members/${id}`);
}

export function getCatalogMember(userId: string) {
  return adminJsonFetch<CatalogMemberDetail>(`/v1/catalog/members/${userId}`);
}

function postMemberAction(
  id: string,
  action: "suspend" | "terminate" | "restore",
  reason: string,
) {
  return adminJsonFetch<MemberDetail>(`/v1/admin/members/${id}/${action}`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function suspendMember(id: string, reason: string) {
  return postMemberAction(id, "suspend", reason);
}

export function terminateMember(id: string, reason: string) {
  return postMemberAction(id, "terminate", reason);
}

export function restoreMember(id: string, reason: string) {
  return postMemberAction(id, "restore", reason);
}

export function patchMemberNote(id: string, adminNote: string | null) {
  return adminJsonFetch<MemberDetail>(`/v1/admin/members/${id}/note`, {
    method: "PATCH",
    body: JSON.stringify({ adminNote }),
  });
}
