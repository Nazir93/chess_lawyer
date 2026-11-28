import type { CatalogMemberDetail, CatalogMemberListResponse } from "@lcc/contracts";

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

export function listCatalogMembers(input: {
  q?: string;
  specialization?: string;
  cursor?: string | null;
}) {
  const params = new URLSearchParams();
  if (input.q) params.set("q", input.q);
  if (input.specialization) params.set("specialization", input.specialization);
  if (input.cursor) params.set("cursor", input.cursor);
  params.set("limit", "30");
  const qs = params.toString();
  return jsonFetch<CatalogMemberListResponse>(
    `/v1/catalog/members${qs ? `?${qs}` : ""}`,
  );
}

export function getCatalogMember(userId: string) {
  return jsonFetch<CatalogMemberDetail>(`/v1/catalog/members/${userId}`);
}

export function fileUrl(path: string | null): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${API_BASE}${path}`;
}
