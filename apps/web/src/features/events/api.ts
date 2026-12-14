import type {
  EventDetail,
  EventListResponse,
  TournamentStandingsResponse,
} from "@lcc/contracts";
import { filenameFromContentDisposition } from "./add-to-calendar.js";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

/** Absolute content URL for a stored file id (venue cover, etc.). */
export function coverFromFileId(id: string | null | undefined): string | undefined {
  if (!id) return undefined;
  return `${API_BASE}/v1/files/${id}/content`;
}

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

export async function listEvents(
  tab: "upcoming" | "past",
  type?: string,
): Promise<{ ok: true; data: EventListResponse } | Fail> {
  try {
    const params = new URLSearchParams({ tab });
    if (type) params.set("type", type);
    const res = await fetch(`${API_BASE}/v1/events?${params}`, {
      credentials: "include",
      headers: { Origin: window.location.origin },
    });
    if (!res.ok) {
      const err = await parseError(res);
      return { ok: false, status: res.status, ...err };
    }
    return { ok: true, data: (await res.json()) as EventListResponse };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}

export async function getEvent(
  id: string,
): Promise<{ ok: true; data: EventDetail } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/events/${id}`, {
      credentials: "include",
      headers: { Origin: window.location.origin },
    });
    if (!res.ok) {
      const err = await parseError(res);
      return { ok: false, status: res.status, ...err };
    }
    return { ok: true, data: (await res.json()) as EventDetail };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}

export function icsUrl(id: string): string {
  return `${API_BASE}/v1/events/${id}/calendar.ics`;
}

export async function fetchEventIcs(
  id: string,
): Promise<{ ok: true; blob: Blob; filename: string } | { ok: false }> {
  try {
    const res = await fetch(icsUrl(id), {
      credentials: "include",
      headers: { Origin: window.location.origin },
    });
    if (!res.ok) return { ok: false };
    const blob = await res.blob();
    const filename = filenameFromContentDisposition(
      res.headers.get("Content-Disposition"),
      `event-${id}.ics`,
    );
    return { ok: true, blob, filename };
  } catch {
    return { ok: false };
  }
}

export async function getEventStandings(
  id: string,
): Promise<{ ok: true; data: TournamentStandingsResponse } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/events/${id}/standings`, {
      credentials: "include",
      headers: { Origin: window.location.origin },
    });
    if (!res.ok) {
      const err = await parseError(res);
      return { ok: false, status: res.status, ...err };
    }
    return {
      ok: true,
      data: (await res.json()) as TournamentStandingsResponse,
    };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}

export async function registerEvent(
  id: string,
  idempotencyKey: string,
): Promise<{ ok: true; data: unknown } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/events/${id}/register`, {
      method: "POST",
      credentials: "include",
      headers: {
        Origin: window.location.origin,
        "Idempotency-Key": idempotencyKey,
      },
    });
    if (!res.ok) {
      const err = await parseError(res);
      return { ok: false, status: res.status, ...err };
    }
    return { ok: true, data: await res.json() };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}

export async function unregisterEvent(
  id: string,
): Promise<{ ok: true; data: unknown } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/events/${id}/unregister`, {
      method: "POST",
      credentials: "include",
      headers: { Origin: window.location.origin },
    });
    if (!res.ok) {
      const err = await parseError(res);
      return { ok: false, status: res.status, ...err };
    }
    return { ok: true, data: await res.json() };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}

export async function acceptOffer(
  eventId: string,
  offerId: string,
): Promise<{ ok: true; data: unknown } | Fail> {
  try {
    const res = await fetch(
      `${API_BASE}/v1/events/${eventId}/offers/${offerId}/accept`,
      {
        method: "POST",
        credentials: "include",
        headers: { Origin: window.location.origin },
      },
    );
    if (!res.ok) {
      const err = await parseError(res);
      return { ok: false, status: res.status, ...err };
    }
    return { ok: true, data: await res.json() };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}

export async function declineOffer(
  eventId: string,
  offerId: string,
): Promise<{ ok: true; data: unknown } | Fail> {
  try {
    const res = await fetch(
      `${API_BASE}/v1/events/${eventId}/offers/${offerId}/decline`,
      {
        method: "POST",
        credentials: "include",
        headers: { Origin: window.location.origin },
      },
    );
    if (!res.ok) {
      const err = await parseError(res);
      return { ok: false, status: res.status, ...err };
    }
    return { ok: true, data: await res.json() };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}
