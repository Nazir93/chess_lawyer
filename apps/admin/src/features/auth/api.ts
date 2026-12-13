import type {
  AdminLoginChallenge,
  AdminMfaSetupConfirmResponse,
  AdminMfaSetupStartResponse,
  AdminPasswordLoginBody,
  AdminSessionResponse,
  TelegramLoginBody,
} from "@lcc/contracts";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

async function parseError(res: Response): Promise<{ code?: string; message: string }> {
  try {
    const body = (await res.json()) as { code?: string; message?: string };
    return { code: body.code, message: body.message ?? res.statusText };
  } catch {
    return { message: res.statusText };
  }
}

type Fail = {
  ok: false;
  status: number;
  code?: string;
  message: string;
  network?: boolean;
};

export async function adminPasswordLogin(
  payload: AdminPasswordLoginBody,
): Promise<{ ok: true; data: AdminLoginChallenge } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/auth/admin/password/login`, {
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
    return { ok: true, data: (await res.json()) as AdminLoginChallenge };
  } catch {
    return { ok: false, status: 0, network: true, message: "network" };
  }
}

export async function adminTelegramLogin(
  payload: TelegramLoginBody,
): Promise<{ ok: true; data: AdminLoginChallenge } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/auth/admin/telegram/login`, {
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
    return { ok: true, data: (await res.json()) as AdminLoginChallenge };
  } catch {
    return { ok: false, status: 0, network: true, message: "network" };
  }
}

export async function adminMfaSetupStart(
  enrollmentToken: string,
): Promise<{ ok: true; data: AdminMfaSetupStartResponse } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/auth/admin/mfa/setup/start`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enrollmentToken }),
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
    return { ok: true, data: (await res.json()) as AdminMfaSetupStartResponse };
  } catch {
    return { ok: false, status: 0, network: true, message: "network" };
  }
}

export async function adminMfaSetupConfirm(
  enrollmentToken: string,
  code: string,
): Promise<{ ok: true; data: AdminMfaSetupConfirmResponse } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/auth/admin/mfa/setup/confirm`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enrollmentToken, code }),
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
    return {
      ok: true,
      data: (await res.json()) as AdminMfaSetupConfirmResponse,
    };
  } catch {
    return { ok: false, status: 0, network: true, message: "network" };
  }
}

export async function adminMfaVerify(
  mfaToken: string,
  code: string,
): Promise<{ ok: true; data: AdminSessionResponse } | Fail> {
  try {
    const res = await fetch(`${API_BASE}/v1/auth/admin/mfa/verify`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mfaToken, code }),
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
    return { ok: true, data: (await res.json()) as AdminSessionResponse };
  } catch {
    return { ok: false, status: 0, network: true, message: "network" };
  }
}

export async function fetchAdminSession(): Promise<
  | { ok: true; data: AdminSessionResponse }
  | { ok: false; status: number; network?: boolean }
> {
  try {
    const res = await fetch(`${API_BASE}/v1/admin/session`, {
      credentials: "include",
    });
    if (!res.ok) return { ok: false, status: res.status };
    return { ok: true, data: (await res.json()) as AdminSessionResponse };
  } catch {
    return { ok: false, status: 0, network: true };
  }
}

export async function adminLogout(): Promise<void> {
  try {
    await fetch(`${API_BASE}/v1/auth/admin/logout`, {
      method: "POST",
      credentials: "include",
    });
  } catch {
    /* best effort */
  }
}
