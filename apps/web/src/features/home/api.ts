import type { HomeResponse } from "@lcc/contracts";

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

export async function fetchHome(): Promise<{ ok: true; data: HomeResponse } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/home`, {
      credentials: "include",
      headers: { Origin: window.location.origin },
    });
    if (!res.ok) {
      const err = await parseError(res);
      return { ok: false, status: res.status, ...err };
    }
    return { ok: true, data: (await res.json()) as HomeResponse };
  } catch {
    return { ok: false, status: 0, message: "network", network: true };
  }
}
