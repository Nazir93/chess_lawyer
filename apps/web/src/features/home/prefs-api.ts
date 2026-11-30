import type { NotificationPrefs } from "@lcc/contracts";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

type Fail = { ok: false; status: number; message: string };

export async function fetchNotificationPrefs(): Promise<
  { ok: true; data: NotificationPrefs } | Fail
> {
  try {
    const res = await fetch(`${API_BASE}/v1/me/notification-prefs`, {
      credentials: "include",
      headers: { Origin: window.location.origin },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, message: res.statusText };
    }
    return { ok: true, data: (await res.json()) as NotificationPrefs };
  } catch {
    return { ok: false, status: 0, message: "network" };
  }
}

export async function patchNotificationPrefs(
  body: Partial<NotificationPrefs>,
): Promise<{ ok: true; data: NotificationPrefs } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/me/notification-prefs`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Origin: window.location.origin,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      return { ok: false, status: res.status, message: res.statusText };
    }
    return { ok: true, data: (await res.json()) as NotificationPrefs };
  } catch {
    return { ok: false, status: 0, message: "network" };
  }
}
