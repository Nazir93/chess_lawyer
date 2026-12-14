const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

export type ApiFail = {
  ok: false;
  status: number;
  code?: string;
  message: string;
};

export async function adminJsonFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | ApiFail> {
  try {
    const headers = new Headers(init?.headers);
    if (!headers.has("Content-Type") && init?.body != null) {
      headers.set("Content-Type", "application/json");
    }
    const res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      ...init,
      headers,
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
