import type { RedeemInviteResponse } from "@lcc/contracts";

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

async function parseError(res: Response): Promise<{ code?: string; message: string }> {
  try {
    const body = (await res.json()) as { code?: string; message?: string };
    return { code: body.code, message: body.message ?? res.statusText };
  } catch {
    return { message: res.statusText };
  }
}

export async function redeemInvite(code: string): Promise<
  | { ok: true; data: RedeemInviteResponse }
  | {
      ok: false;
      status: number;
      code?: string;
      message: string;
      network?: boolean;
    }
> {
  try {
    const res = await fetch(`${API_BASE}/v1/invites/redeem`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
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
    return { ok: true, data: (await res.json()) as RedeemInviteResponse };
  } catch {
    return {
      ok: false,
      status: 0,
      network: true,
      message: "network",
    };
  }
}
