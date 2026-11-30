const INVITE_START_PREFIX = "invite_";
const AUTOSUBMIT_PREFIX = "lcc.invite.autosubmit.";

/** Extract opaque code from Telegram start_param / startParam. */
export function codeFromStartParam(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith(INVITE_START_PREFIX)) return null;
  const code = trimmed.slice(INVITE_START_PREFIX.length).trim();
  return code.length > 0 ? code : null;
}

/** PWA query `?invite=<code>`. */
export function codeFromQuery(search = window.location.search): string | null {
  const value = new URLSearchParams(search).get("invite");
  if (!value) return null;
  const code = value.trim();
  return code.length > 0 ? code : null;
}

/** Remove `invite` from the address bar so reloads do not re-submit. */
export function stripInviteQueryFromUrl(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("invite")) return;
  url.searchParams.delete("invite");
  const next = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState({}, "", next);
}

/**
 * Auto-submit at most once per code per tab session.
 * Returns false if this code was already auto-submitted.
 */
export function claimInviteAutoSubmit(code: string): boolean {
  try {
    const key = `${AUTOSUBMIT_PREFIX}${code}`;
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
    return true;
  } catch {
    return true;
  }
}

export function resolveIncomingInviteCode(input: {
  startParam?: string | null;
  search?: string;
}): string | null {
  return (
    codeFromStartParam(input.startParam) ??
    codeFromQuery(input.search ?? window.location.search)
  );
}
