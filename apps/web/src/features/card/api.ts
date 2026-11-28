import type { CheckinVerifyResponse, MembershipCard, MeResponse } from "@lcc/contracts";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

type Fail = { ok: false; status: number; message: string; network?: boolean };

async function jsonFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | Fail> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      headers: {
        Origin: window.location.origin,
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
      ...init,
    });
    if (!res.ok) {
      return { ok: false, status: res.status, message: res.statusText };
    }
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}

export function fetchMembershipCard() {
  return jsonFetch<MembershipCard>("/v1/me/card");
}

export function fetchMe() {
  return jsonFetch<MeResponse>("/v1/me");
}

export function verifyCheckin(body: { eventId: string; token: string }) {
  return jsonFetch<CheckinVerifyResponse>("/v1/checkin/verify", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function getEventTitle(eventId: string) {
  return jsonFetch<{ title: string }>(`/v1/events/${eventId}`);
}
