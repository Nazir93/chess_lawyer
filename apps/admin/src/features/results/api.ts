import type { PutTournamentGamesBody, TournamentAdminDetail } from "@lcc/contracts";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

type Fail = {
  ok: false;
  status: number;
  code?: string;
  message: string;
  issues?: Array<{ code: string; message: string; index?: number }>;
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
      let issues: Fail["issues"];
      try {
        const body = (await res.json()) as {
          code?: string;
          message?: string;
          issues?: Array<{ code: string; message: string; index?: number }>;
        };
        code = body.code;
        message = body.message ?? message;
        issues = body.issues;
      } catch {
        /* ignore */
      }
      return { ok: false, status: res.status, code, message, issues };
    }
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0, message: "network" };
  }
}

export function getTournament(eventId: string) {
  return jsonFetch<TournamentAdminDetail>(`/v1/admin/tournaments/${eventId}`);
}

export function putTournamentGames(eventId: string, body: PutTournamentGamesBody) {
  return jsonFetch<TournamentAdminDetail>(`/v1/admin/tournaments/${eventId}/games`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function importTournamentCsv(eventId: string, csv: string) {
  return jsonFetch<TournamentAdminDetail>(`/v1/admin/tournaments/${eventId}/import`, {
    method: "POST",
    body: JSON.stringify({ csv }),
  });
}

export function validateTournament(eventId: string) {
  return jsonFetch<{
    ok: boolean;
    issues: Array<{ code: string; message: string; index?: number }>;
  }>(`/v1/admin/tournaments/${eventId}/validate`, { method: "POST" });
}

export function submitTournament(eventId: string) {
  return jsonFetch<TournamentAdminDetail>(`/v1/admin/tournaments/${eventId}/submit`, {
    method: "POST",
  });
}

export function publishTournament(eventId: string) {
  return jsonFetch<TournamentAdminDetail>(`/v1/admin/tournaments/${eventId}/publish`, {
    method: "POST",
  });
}
