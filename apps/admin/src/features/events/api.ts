import type {
  CreateEventBody,
  EventDetail,
  EventListResponse,
  EventOrganizersResponse,
  EventParticipantsResponse,
  RegistrationResponse,
  VenueListResponse,
} from "@lcc/contracts";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

type Fail = {
  ok: false;
  status: number;
  code?: string;
  message: string;
};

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
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0, message: "network" };
  }
}

export function listAdminEvents(status?: string) {
  const q = status ? `?status=${encodeURIComponent(status)}` : "";
  return jsonFetch<EventListResponse>(`/v1/admin/events${q}`);
}

export function listVenuesForEvents() {
  return jsonFetch<VenueListResponse>("/v1/admin/venues");
}

export function createEvent(body: CreateEventBody) {
  return jsonFetch<EventDetail>("/v1/admin/events", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function publishEvent(id: string) {
  return jsonFetch<EventDetail>(`/v1/admin/events/${id}/publish`, {
    method: "POST",
  });
}

export function cancelEvent(id: string, reason: string) {
  return jsonFetch<EventDetail>(`/v1/admin/events/${id}/cancel`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function completeEvent(id: string) {
  return jsonFetch<EventDetail>(`/v1/admin/events/${id}/complete`, {
    method: "POST",
  });
}

export function announceEvent(id: string, idempotencyKey: string) {
  return jsonFetch<EventDetail>(`/v1/admin/events/${id}/announce`, {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function listParticipants(id: string) {
  return jsonFetch<EventParticipantsResponse>(`/v1/admin/events/${id}/participants`);
}

export function listOrganizers(id: string) {
  return jsonFetch<EventOrganizersResponse>(`/v1/admin/events/${id}/organizers`);
}

export function assignOrganizer(id: string, userId: string) {
  return jsonFetch<EventOrganizersResponse>(`/v1/admin/events/${id}/organizers`, {
    method: "POST",
    body: JSON.stringify({ userId }),
  });
}

export function checkInByNumber(id: string, membershipNumber: string) {
  return jsonFetch<RegistrationResponse>(`/v1/admin/events/${id}/checkin`, {
    method: "POST",
    body: JSON.stringify({ membershipNumber }),
  });
}

export function onsiteRegister(id: string, membershipNumber: string) {
  return jsonFetch<RegistrationResponse>(`/v1/admin/events/${id}/onsite-register`, {
    method: "POST",
    body: JSON.stringify({ membershipNumber }),
  });
}
