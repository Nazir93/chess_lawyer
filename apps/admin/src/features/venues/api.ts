import type { FileResponse, VenueDetail, VenueListResponse } from "@lcc/contracts";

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
    if (res.status === 204) return { ok: true, data: undefined as T };
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0, message: "network" };
  }
}

export function listVenues(includeArchived = false) {
  const q = includeArchived ? "?includeArchived=1" : "";
  return jsonFetch<VenueListResponse>(`/v1/admin/venues${q}`);
}

export function createVenue(body: {
  name: string;
  address: string;
  mapUrl?: string | null;
  coverFileId?: string | null;
}) {
  return jsonFetch<VenueDetail>("/v1/admin/venues", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function archiveVenue(id: string) {
  return jsonFetch<VenueDetail>(`/v1/admin/venues/${id}/archive`, {
    method: "POST",
  });
}

export function uploadVenueCover(mime: string, contentBase64: string) {
  return jsonFetch<FileResponse>("/v1/files", {
    method: "POST",
    body: JSON.stringify({ kind: "venue", mime, contentBase64 }),
  });
}

export function fileToBase64(
  file: File,
): Promise<{ mime: string; contentBase64: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read failed"));
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const base64 = result.includes(",") ? result.split(",")[1]! : result;
      resolve({ mime: file.type, contentBase64: base64 });
    };
    reader.readAsDataURL(file);
  });
}
