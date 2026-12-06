import type { RatingLeaderboardResponse } from "@lcc/contracts";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

type Fail = {
  ok: false;
  status: number;
  message: string;
  network?: boolean;
};

export async function listRatings(input?: {
  limit?: number;
  cursor?: string | null;
}): Promise<{ ok: true; data: RatingLeaderboardResponse } | Fail> {
  try {
    const params = new URLSearchParams();
    params.set("limit", String(input?.limit ?? 50));
    if (input?.cursor) params.set("cursor", input.cursor);
    const res = await fetch(`${API_BASE}/v1/ratings?${params}`, {
      credentials: "include",
      headers: { Origin: window.location.origin },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, message: res.statusText };
    }
    return {
      ok: true,
      data: (await res.json()) as RatingLeaderboardResponse,
    };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}

export function fileUrl(path: string | null): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${API_BASE}${path}`;
}
