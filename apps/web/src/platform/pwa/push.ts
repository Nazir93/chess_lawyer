const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

export function isPwaStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const displayStandalone = window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone =
    "standalone" in navigator &&
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return displayStandalone || iosStandalone;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

async function parseError(res: Response): Promise<{ code?: string; message: string }> {
  try {
    const body = (await res.json()) as { code?: string; message?: string };
    return { code: body.code, message: body.message ?? res.statusText };
  } catch {
    return { message: res.statusText };
  }
}

export async function fetchVapidPublicKey(): Promise<
  | { ok: true; publicKey: string }
  | { ok: false; status: number; code?: string; message: string }
> {
  try {
    const res = await fetch(`${API_BASE}/v1/push/vapid-public-key`, {
      credentials: "include",
    });
    if (!res.ok) {
      const err = await parseError(res);
      return { ok: false, status: res.status, code: err.code, message: err.message };
    }
    const data = (await res.json()) as { publicKey: string };
    return { ok: true, publicKey: data.publicKey };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "network",
    };
  }
}

export async function postPushSubscribe(input: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  try {
    const res = await fetch(`${API_BASE}/v1/push/subscribe`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      const err = await parseError(res);
      return { ok: false, status: res.status, message: err.message };
    }
    return { ok: true };
  } catch {
    return { ok: false, status: 0, message: "network" };
  }
}

export async function deletePushSubscribe(endpoint?: string): Promise<void> {
  try {
    await fetch(`${API_BASE}/v1/push/subscribe`, {
      method: "DELETE",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(endpoint ? { endpoint } : {}),
    });
  } catch {
    /* best effort */
  }
}

export async function getLocalPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

/**
 * P03: call only after user gesture and explain UI.
 * iOS: only when installed (standalone).
 */
export async function enableWebPush(): Promise<
  | { ok: true }
  | {
      ok: false;
      reason: "unsupported" | "not_standalone" | "denied" | "api" | "network";
      message?: string;
    }
> {
  if (!isPushSupported()) return { ok: false, reason: "unsupported" };
  if (!isPwaStandalone()) return { ok: false, reason: "not_standalone" };

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return { ok: false, reason: "denied" };
  }

  const vapid = await fetchVapidPublicKey();
  if (!vapid.ok) {
    return {
      ok: false,
      reason: vapid.status === 0 ? "network" : "api",
      message: vapid.message,
    };
  }

  const reg = await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapid.publicKey) as BufferSource,
    }));

  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    return { ok: false, reason: "api", message: "incomplete subscription" };
  }

  const saved = await postPushSubscribe({
    endpoint: json.endpoint,
    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
  });
  if (!saved.ok) {
    return {
      ok: false,
      reason: saved.status === 0 ? "network" : "api",
      message: saved.message,
    };
  }
  return { ok: true };
}

export async function disableWebPushLocalAndServer(): Promise<void> {
  const sub = await getLocalPushSubscription();
  if (sub) {
    await deletePushSubscribe(sub.endpoint);
    try {
      await sub.unsubscribe();
    } catch {
      /* ignore */
    }
  } else {
    await deletePushSubscribe();
  }
}
