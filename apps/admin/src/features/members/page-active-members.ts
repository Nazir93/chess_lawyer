import type { MemberListItem, MemberListResponse } from "@lcc/contracts";
import type { ApiFail } from "../../lib/api.js";

export const ACTIVE_MEMBER_PAGE_LIMIT = 50;
export const ACTIVE_MEMBER_MAX_PAGES = 40;

type PageOk = { ok: true; data: MemberListResponse };
type PageResult = PageOk | ApiFail;

export async function collectActiveMemberPages(
  fetchPage: (opts: { cursor: string | null; limit: number }) => Promise<PageResult>,
): Promise<
  { ok: true; data: { items: MemberListItem[]; nextCursor: null } } | ApiFail
> {
  const items: MemberListItem[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < ACTIVE_MEMBER_MAX_PAGES; page += 1) {
    const res = await fetchPage({
      cursor,
      limit: ACTIVE_MEMBER_PAGE_LIMIT,
    });
    if (!res.ok) return res;
    items.push(...res.data.items);
    if (!res.data.nextCursor) {
      return { ok: true, data: { items, nextCursor: null } };
    }
    cursor = res.data.nextCursor;
  }
  return { ok: true, data: { items, nextCursor: null } };
}
