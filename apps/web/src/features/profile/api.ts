import type {
  MyProfile,
  PatchMyProfileBody,
  PatchMySettingsBody,
} from "@lcc/contracts";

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
    if (res.status === 204) {
      return { ok: true, data: undefined as T };
    }
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}

export function fetchMyProfile() {
  return jsonFetch<MyProfile>("/v1/me/profile");
}

export function patchMyProfile(body: PatchMyProfileBody) {
  return jsonFetch<MyProfile>("/v1/me/profile", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function patchMySettings(body: PatchMySettingsBody) {
  return jsonFetch<MyProfile>("/v1/me/settings", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function uploadAvatar(input: {
  mime: "image/jpeg" | "image/png" | "image/webp";
  contentBase64: string;
}) {
  return jsonFetch<MyProfile>("/v1/me/avatar", {
    method: "POST",
    body: JSON.stringify({
      kind: "avatar",
      mime: input.mime,
      contentBase64: input.contentBase64,
    }),
  });
}

export function deleteAvatar() {
  return jsonFetch<MyProfile>("/v1/me/avatar", { method: "DELETE" });
}

export function requestErasure() {
  return jsonFetch<{ id: string; status: string; dueAt: string }>(
    "/v1/me/erasure-request",
    { method: "POST", body: "{}" },
  );
}

export function fileUrl(path: string | null): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${API_BASE}${path}`;
}
