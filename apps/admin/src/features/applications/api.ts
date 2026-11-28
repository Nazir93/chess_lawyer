import type { ApplicationDetail, ApplicationListResponse } from "@lcc/contracts";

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
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0, network: true, message: "network" };
  }
}

export function listApplications(status?: string, cursor?: string) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (cursor) params.set("cursor", cursor);
  const q = params.toString() ? `?${params.toString()}` : "";
  return jsonFetch<ApplicationListResponse>(`/v1/admin/applications${q}`);
}

export function getApplication(id: string) {
  return jsonFetch<ApplicationDetail>(`/v1/admin/applications/${id}`);
}

export function needsInfo(id: string, message: string) {
  return jsonFetch<ApplicationDetail>(`/v1/admin/applications/${id}/needs-info`, {
    method: "POST",
    body: JSON.stringify({ message }),
  });
}

export function approveApplication(id: string, reason: string) {
  return jsonFetch<ApplicationDetail>(`/v1/admin/applications/${id}/approve`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function rejectApplication(id: string, reason: string) {
  return jsonFetch<ApplicationDetail>(`/v1/admin/applications/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}
