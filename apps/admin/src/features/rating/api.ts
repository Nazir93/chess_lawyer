import type {
  RatingLeaderboardResponse,
  RatingLedgerResponse,
  RatingRecalculateResponse,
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

export function listLeaderboard(input?: { limit?: number; cursor?: string | null }) {
  const params = new URLSearchParams();
  if (input?.limit != null) params.set("limit", String(input.limit));
  if (input?.cursor) params.set("cursor", input.cursor);
  const q = params.toString();
  return jsonFetch<RatingLeaderboardResponse>(`/v1/ratings${q ? `?${q}` : ""}`);
}

export function listRatingLedger(input?: { memberId?: string; limit?: number }) {
  const params = new URLSearchParams();
  if (input?.memberId) params.set("memberId", input.memberId);
  if (input?.limit != null) params.set("limit", String(input.limit));
  const q = params.toString();
  return jsonFetch<RatingLedgerResponse>(`/v1/admin/rating/ledger${q ? `?${q}` : ""}`);
}

export function recalculateRating(tournamentId: string) {
  return jsonFetch<RatingRecalculateResponse>(`/v1/admin/rating/recalculate`, {
    method: "POST",
    body: JSON.stringify({ tournamentId }),
  });
}
