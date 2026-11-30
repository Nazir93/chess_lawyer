import type { ApplicationDetail, PatchApplicationBody } from "@lcc/contracts";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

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

async function jsonFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | Fail> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      ...init,
    });
    if (!res.ok) {
      const err = await parseError(res);
      return {
        ok: false,
        status: res.status,
        code: err.code,
        message: err.message,
      };
    }
    if (res.status === 204) {
      return { ok: true, data: undefined as T };
    }
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0, network: true, message: "network" };
  }
}

export function createApplication() {
  return jsonFetch<ApplicationDetail>("/v1/applications", { method: "POST" });
}

export function getMyApplication() {
  return jsonFetch<ApplicationDetail>("/v1/applications/me");
}

export function patchMyApplication(body: PatchApplicationBody) {
  return jsonFetch<ApplicationDetail>("/v1/applications/me", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function submitMyApplication() {
  return jsonFetch<ApplicationDetail>("/v1/applications/me/submit", {
    method: "POST",
  });
}

export function withdrawMyApplication() {
  return jsonFetch<ApplicationDetail>("/v1/applications/me/withdraw", {
    method: "POST",
  });
}

export function getConsentVersions() {
  return jsonFetch<Record<string, string>>("/v1/me/consent-versions");
}

export function acceptConsent(document: string, version: string) {
  return jsonFetch<{ document: string; version: string }>("/v1/me/consents", {
    method: "POST",
    body: JSON.stringify({ document, version }),
  });
}
