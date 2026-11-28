import type {
  MarkNotificationsReadResponse,
  NotificationsListResponse,
} from "@lcc/contracts";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

type Fail = { ok: false; status: number; message: string; network?: boolean };

export async function listNotifications(): Promise<
  { ok: true; data: NotificationsListResponse } | Fail
> {
  try {
    const res = await fetch(`${API_BASE}/v1/notifications?limit=40`, {
      credentials: "include",
      headers: {
        Origin: window.location.origin,
        "Cache-Control": "no-store",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      return { ok: false, status: res.status, message: res.statusText };
    }
    return { ok: true, data: (await res.json()) as NotificationsListResponse };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}

export async function markNotificationsRead(
  ids?: string[],
): Promise<{ ok: true; data: MarkNotificationsReadResponse } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/notifications/read`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Origin: window.location.origin,
        "Cache-Control": "no-store",
      },
      cache: "no-store",
      body: JSON.stringify(ids ? { ids } : {}),
    });
    if (!res.ok) {
      return { ok: false, status: res.status, message: res.statusText };
    }
    return {
      ok: true,
      data: (await res.json()) as MarkNotificationsReadResponse,
    };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}
