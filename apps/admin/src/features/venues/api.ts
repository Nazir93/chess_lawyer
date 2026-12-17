import type { FileResponse, VenueDetail, VenueListResponse } from "@lcc/contracts";
import { adminJsonFetch } from "../../lib/api.js";

export function listVenues(includeArchived = false) {
  const q = includeArchived ? "?includeArchived=1" : "";
  return adminJsonFetch<VenueListResponse>(`/v1/admin/venues${q}`);
}

export function createVenue(body: {
  name: string;
  address: string;
  metro?: string | null;
  mapUrl?: string | null;
  coverFileId?: string | null;
}) {
  return adminJsonFetch<VenueDetail>("/v1/admin/venues", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function patchVenue(
  id: string,
  body: {
    name?: string;
    address?: string;
    metro?: string | null;
    mapUrl?: string | null;
    coverFileId?: string | null;
  },
) {
  return adminJsonFetch<VenueDetail>(`/v1/admin/venues/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function archiveVenue(id: string) {
  return adminJsonFetch<VenueDetail>(`/v1/admin/venues/${id}/archive`, {
    method: "POST",
  });
}

export function uploadVenueCover(mime: string, contentBase64: string) {
  return adminJsonFetch<FileResponse>("/v1/files", {
    method: "POST",
    body: JSON.stringify({ kind: "venue", mime, contentBase64 }),
  });
}

export function deleteFile(id: string) {
  return adminJsonFetch<void>(`/v1/files/${id}`, { method: "DELETE" });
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
