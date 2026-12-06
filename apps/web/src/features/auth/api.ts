import type {
  MeResponse,
  MiniAppAuthResponse,
  TelegramLoginBody,
  TelegramLoginResponse,
} from "@lcc/contracts";

/** Same origin by default (Vite proxy / Caddy). Override only for cross origin probes. */
const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

async function parseError(res: Response): Promise<{ code?: string; message: string }> {
  try {
    const body = (await res.json()) as { code?: string; message?: string };
    return {
      code: body.code,
      message: body.message ?? res.statusText,
    };
  } catch {
    return { message: res.statusText };
  }
}

export async function fetchMe(): Promise<
  | { ok: true; data: MeResponse }
  | { ok: false; status: number; code?: string; network?: boolean }
> {
  try {
    const res = await fetch(`${API_BASE}/v1/me`, {
      credentials: "include",
    });
    if (res.status === 401) return { ok: false, status: 401 };
    if (!res.ok) {
      const err = await parseError(res);
      return { ok: false, status: res.status, code: err.code };
    }
    return { ok: true, data: (await res.json()) as MeResponse };
  } catch {
    return { ok: false, status: 0, network: true };
  }
}

export async function authMiniApp(
  initData: string,
): Promise<
  | { ok: true; data: MiniAppAuthResponse }
  | { ok: false; status: number; code?: string; message: string; network?: boolean }
> {
  try {
    const res = await fetch(`${API_BASE}/v1/auth/telegram/miniapp`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ initData }),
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
    return { ok: true, data: (await res.json()) as MiniAppAuthResponse };
  } catch {
    return {
      ok: false,
      status: 0,
      network: true,
      message: "network",
    };
  }
}

export async function authHandoff(
  token: string,
): Promise<
  | { ok: true; data: MiniAppAuthResponse }
  | { ok: false; status: number; code?: string; message: string; network?: boolean }
> {
  try {
    const res = await fetch(`${API_BASE}/v1/auth/telegram/handoff`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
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
    return { ok: true, data: (await res.json()) as MiniAppAuthResponse };
  } catch {
    return {
      ok: false,
      status: 0,
      network: true,
      message: "network",
    };
  }
}

export async function authTelegramLogin(
  payload: TelegramLoginBody,
): Promise<
  | { ok: true; data: TelegramLoginResponse }
  | { ok: false; status: number; code?: string; message: string; network?: boolean }
> {
  try {
    const res = await fetch(`${API_BASE}/v1/auth/telegram/login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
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
    return { ok: true, data: (await res.json()) as TelegramLoginResponse };
  } catch {
    return {
      ok: false,
      status: 0,
      network: true,
      message: "network",
    };
  }
}

export async function logoutSession(): Promise<void> {
  try {
    const { disableWebPushLocalAndServer } = await import("../../platform/pwa/push.js");
    await disableWebPushLocalAndServer();
  } catch {
    /* push best effort */
  }
  try {
    await fetch(`${API_BASE}/v1/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
  } catch {
    /* best effort */
  }
  const { clearAppCaches } = await import("../../platform/pwa/telegram-login.js");
  await clearAppCaches();
}
