import type { MemberDetail, MemberListResponse } from "@lcc/contracts";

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

async function jsonFetch<T>(path: string): Promise<{ ok: true; data: T } | Fail> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      headers: {
        Origin: window.location.origin,
      },
    });
    if (!res.ok) {
      const err = await parseError(res);
      return { ok: false, status: res.status, ...err };
    }
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}

export function listMembers(cursor?: string | null) {
  const q = new URLSearchParams();
  if (cursor) q.set("cursor", cursor);
  const qs = q.toString();
  return jsonFetch<MemberListResponse>(`/v1/admin/members${qs ? `?${qs}` : ""}`);
}

export function getMember(id: string) {
  return jsonFetch<MemberDetail>(`/v1/admin/members/${id}`);
}

async function postMemberAction(
  id: string,
  action: "suspend" | "terminate" | "restore",
  reason: string,
): Promise<{ ok: true; data: MemberDetail } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/admin/members/${id}/${action}`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Origin: window.location.origin,
      },
      body: JSON.stringify({ reason }),
    });
    if (!res.ok) {
      const err = await parseError(res);
      return { ok: false, status: res.status, ...err };
    }
    return { ok: true, data: (await res.json()) as MemberDetail };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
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
