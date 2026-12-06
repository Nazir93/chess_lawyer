import type { LeadDetail, LeadInviteResponse, LeadListResponse } from "@lcc/contracts";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

type Fail = {
  ok: false;
  status: number;
  code?: string;
  message: string;
  network?: boolean;
};

async function parseError(res: Response): Promise<{ code?: string; message: string }> {
  try {
    const body = (await res.json()) as { code?: string; message?: string };
    return { code: body.code, message: body.message ?? res.statusText };
  } catch {
    return { message: res.statusText };
  }
}

async function jsonFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | Fail> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Origin: window.location.origin,
        ...(init?.headers ?? {}),
      },
      ...init,
    });
    if (!res.ok) {
      const err = await parseError(res);
      return {
        ok: false,
        status: res.status,
        code: err.code,
        message: err.message,
      };
    }
    if (res.status === 204) {
      return { ok: true, data: undefined as T };
    }
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0, network: true, message: "network" };
  }
}

export function listLeads(status?: string, cursor?: string) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (cursor) params.set("cursor", cursor);
  const q = params.toString() ? `?${params.toString()}` : "";
  return jsonFetch<LeadListResponse>(`/v1/admin/leads${q}`);
}

export function getLead(id: string) {
  return jsonFetch<LeadDetail>(`/v1/admin/leads/${id}`);
}

export function patchLead(
  id: string,
  body: { status?: string; adminNote?: string | null },
) {
  return jsonFetch<LeadDetail>(`/v1/admin/leads/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function inviteLead(id: string) {
  return jsonFetch<LeadInviteResponse>(`/v1/admin/leads/${id}/invite`, {
    method: "POST",
  });
}
