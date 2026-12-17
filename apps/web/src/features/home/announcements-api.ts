import type { AnnouncementListResponse } from "@lcc/contracts";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

type Fail = { ok: false; status: number; message: string; network?: boolean };

async function jsonFetch<T>(path: string): Promise<{ ok: true; data: T } | Fail> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      headers: { Origin: window.location.origin },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, message: res.statusText };
    }
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}

export function listAnnouncements(cursor?: string | null) {
  const q = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  return jsonFetch<AnnouncementListResponse>(`/v1/announcements${q}`);
}

export function getAnnouncement(id: string) {
  return jsonFetch<{
    id: string;
    title: string;
    body: string;
    bodyPreview: string;
    imageFileId: string | null;
    publishedAt: string;
  }>(`/v1/announcements/${id}`);
}
