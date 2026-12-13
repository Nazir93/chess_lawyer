import type {
  AdminRoleItem,
  AdminRoleListResponse,
  AssignAdminRoleBody,
  AuditLogListResponse,
  BusinessRuleItem,
  BusinessRuleListResponse,
  ErasureRequestListResponse,
  PatchErasureRequestBody,
} from "@lcc/contracts";

type Fail = { ok: false; status: number };

async function req<T>(
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | Fail> {
  const res = await fetch(path, {
    credentials: "include",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) return { ok: false, status: res.status };
  if (res.status === 204) return { ok: true, data: undefined as T };
  return { ok: true, data: (await res.json()) as T };
}

export function listAudit(query?: {
  limit?: number;
  cursor?: string | null;
  action?: string;
  actorId?: string;
  entityType?: string;
  entityId?: string;
  from?: string;
  to?: string;
}) {
  const q = new URLSearchParams();
  if (query?.limit) q.set("limit", String(query.limit));
  if (query?.cursor) q.set("cursor", query.cursor);
  if (query?.action) q.set("action", query.action);
  if (query?.actorId) q.set("actorId", query.actorId);
  if (query?.entityType) q.set("entityType", query.entityType);
  if (query?.entityId) q.set("entityId", query.entityId);
  if (query?.from) q.set("from", query.from);
  if (query?.to) q.set("to", query.to);
  const qs = q.toString();
  return req<AuditLogListResponse>(`/v1/admin/audit${qs ? `?${qs}` : ""}`);
}

export function listRoles() {
  return req<AdminRoleListResponse>("/v1/admin/roles");
}

export function assignRole(body: AssignAdminRoleBody) {
  return req<AdminRoleItem>("/v1/admin/roles", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function revokeRole(roleId: string) {
  return req<{ ok: true }>(`/v1/admin/roles/${roleId}`, { method: "DELETE" });
}

export function listBusinessRules() {
  return req<BusinessRuleListResponse>("/v1/admin/settings/business-rules");
}

export function patchBusinessRule(code: string, value: unknown) {
  return req<BusinessRuleItem>(`/v1/admin/settings/business-rules/${code}`, {
    method: "PATCH",
    body: JSON.stringify({ value }),
  });
}

export function listErasureRequests() {
  return req<ErasureRequestListResponse>("/v1/admin/erasure-requests");
}

export function patchErasureRequest(id: string, body: PatchErasureRequestBody) {
  return req<{ id: string; status: string }>(`/v1/admin/erasure-requests/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function exportMembers(): Promise<{ ok: true } | Fail> {
  const res = await fetch("/v1/admin/members/export", {
    method: "POST",
    credentials: "include",
  });
  if (!res.ok) return { ok: false, status: res.status };
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "members-export.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
  return { ok: true };
}
