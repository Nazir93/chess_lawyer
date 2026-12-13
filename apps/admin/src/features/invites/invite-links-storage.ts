/** Same-tab cache of invite plaintext after create (AC-4). Not durable across tabs. */

export type StoredInviteLinks = {
  code: string;
  appLink: string;
  telegramLink: string | null;
};

const LINKS_KEY = "lcc.admin.inviteLinks";

export function readStoredInviteLinks(): Record<string, StoredInviteLinks> {
  try {
    const raw = sessionStorage.getItem(LINKS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, StoredInviteLinks>;
  } catch {
    return {};
  }
}

export function writeStoredInviteLink(id: string, links: StoredInviteLinks) {
  try {
    const all = readStoredInviteLinks();
    all[id] = links;
    sessionStorage.setItem(LINKS_KEY, JSON.stringify(all));
  } catch {
    /* quota / private mode */
  }
}

export function clearStoredInviteLink(id: string) {
  try {
    const all = readStoredInviteLinks();
    delete all[id];
    sessionStorage.setItem(LINKS_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

export function clearInviteLinksStorage() {
  try {
    sessionStorage.removeItem(LINKS_KEY);
  } catch {
    /* ignore quota / private mode */
  }
}
