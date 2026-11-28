import type {
  InviteListResponse,
  InviteRedemptionsResponse,
  IssueInviteBody,
  IssueInviteResponse,
} from "@lcc/contracts";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

async function parseError(res: Response): Promise<{ code?: string; message: string }> {
  try {
    const body = (await res.json()) as { code?: string; message?: string };
    return { code: body.code, message: body.message ?? res.statusText };
  } catch {
    return { message: res.statusText };
  }
}

type Fail = {
  ok: false;
  status: number;
  code?: string;
  message: string;
  network?: boolean;
};

export async function issueInvite(
  body: IssueInviteBody,
): Promise<{ ok: true; data: IssueInviteResponse } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/admin/invites`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Origin: window.location.origin,
      },
      body: JSON.stringify(body),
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
    return { ok: true, data: (await res.json()) as IssueInviteResponse };
  } catch {
    return { ok: false, status: 0, network: true, message: "network" };
  }
}

export async function listInvites(query?: {
  status?: string;
  kind?: string;
}): Promise<{ ok: true; data: InviteListResponse } | Fail> {
  try {
    const params = new URLSearchParams();
    if (query?.status) params.set("status", query.status);
    if (query?.kind) params.set("kind", query.kind);
    const qs = params.toString();
    const res = await fetch(`${API_BASE}/v1/admin/invites${qs ? `?${qs}` : ""}`, {
      credentials: "include",
      headers: { Origin: window.location.origin },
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
    return { ok: true, data: (await res.json()) as InviteListResponse };
  } catch {
    return { ok: false, status: 0, network: true, message: "network" };
  }
}

export async function revokeInvite(id: string): Promise<{ ok: true } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/admin/invites/${id}/revoke`, {
      method: "POST",
      credentials: "include",
      headers: { Origin: window.location.origin },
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
    return { ok: true };
  } catch {
    return { ok: false, status: 0, network: true, message: "network" };
  }
}

export async function listRedemptions(
  id: string,
): Promise<{ ok: true; data: InviteRedemptionsResponse } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/admin/invites/${id}/redemptions`, {
      credentials: "include",
      headers: { Origin: window.location.origin },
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
    return {
      ok: true,
      data: (await res.json()) as InviteRedemptionsResponse,
    };
  } catch {
    return { ok: false, status: 0, network: true, message: "network" };
  }
}
