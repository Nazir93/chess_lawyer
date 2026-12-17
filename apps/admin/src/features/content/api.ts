import type {
  AdminAnnouncementListResponse,
  AnnouncementDetail,
  BroadcastPreviewResponse,
  BroadcastSendResponse,
  MessageTemplateListResponse,
  MessageTemplateItem,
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
    if (res.status === 204) return { ok: true, data: undefined as T };
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0, message: "network" };
  }
}

export function listAnnouncements(status?: string) {
  const q = status ? `?status=${encodeURIComponent(status)}` : "";
  return jsonFetch<AdminAnnouncementListResponse>(`/v1/admin/announcements${q}`);
}

export function createAnnouncement(body: {
  title: string;
  body: string;
  imageFileId?: string | null;
}) {
  return jsonFetch<AnnouncementDetail>("/v1/admin/announcements", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function patchAnnouncement(
  id: string,
  body: { title?: string; body?: string; imageFileId?: string | null },
) {
  return jsonFetch<AnnouncementDetail>(`/v1/admin/announcements/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function publishAnnouncement(id: string, notify?: boolean) {
  return jsonFetch<AnnouncementDetail>(`/v1/admin/announcements/${id}/publish`, {
    method: "POST",
    body: JSON.stringify(notify === undefined ? {} : { notify }),
  });
}

export function unpublishAnnouncement(id: string) {
  return jsonFetch<AnnouncementDetail>(`/v1/admin/announcements/${id}/unpublish`, {
    method: "POST",
  });
}

export function listMessageTemplates() {
  return jsonFetch<MessageTemplateListResponse>("/v1/admin/message-templates");
}

export function patchMessageTemplate(key: string, body: string) {
  return jsonFetch<MessageTemplateItem>(
    `/v1/admin/message-templates/${encodeURIComponent(key)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ body }),
    },
  );
}

export function previewBroadcast() {
  return jsonFetch<BroadcastPreviewResponse>("/v1/admin/broadcasts/preview");
}

export function sendBroadcast(
  body: {
    reason: "club_notice" | "event_reminder_extra" | "safety" | "other";
    note: string;
    title: string;
    body: string;
  },
  idempotencyKey: string,
) {
  return jsonFetch<BroadcastSendResponse>("/v1/admin/broadcasts", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(body),
  });
}

export function sendBroadcastTest(body: {
  reason: "club_notice" | "event_reminder_extra" | "safety" | "other";
  note: string;
  title: string;
  body: string;
}) {
  return jsonFetch<BroadcastSendResponse>("/v1/admin/broadcasts/test", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
