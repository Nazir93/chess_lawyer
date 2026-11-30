import type { MyEventsResponse } from "@lcc/contracts";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

type Fail = {
  ok: false;
  status: number;
  code?: string;
  message: string;
  network?: boolean;
};

export async function listMyEvents(
  tab: "upcoming" | "waitlist" | "past",
): Promise<{ ok: true; data: MyEventsResponse } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/me/events?tab=${encodeURIComponent(tab)}`, {
      credentials: "include",
      headers: { Origin: window.location.origin },
    });
    if (!res.ok) {
      let message = res.statusText;
      let code: string | undefined;
      try {
        const body = (await res.json()) as { code?: string; message?: string };
        code = body.code;
        message = body.message ?? message;
      } catch {
        /* ignore */
      }
      return { ok: false, status: res.status, code, message };
    }
    return { ok: true, data: (await res.json()) as MyEventsResponse };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}
