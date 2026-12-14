import { describe, expect, it, vi } from "vitest";
import type { MemberListItem } from "@lcc/contracts";
import {
  ACTIVE_MEMBER_MAX_PAGES,
  ACTIVE_MEMBER_PAGE_LIMIT,
  collectActiveMemberPages,
} from "./page-active-members.js";

const member = (id: string): MemberListItem =>
  ({
    id,
    userId: id,
    number: `LCC-${id}`,
    displayName: id,
    status: "active",
  }) as MemberListItem;

describe("collectActiveMemberPages", () => {
  it("follows cursors until nextCursor is null", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        data: { items: [member("a")], nextCursor: "c2" },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: { items: [member("b")], nextCursor: null },
      });
    const res = await collectActiveMemberPages(fetchPage);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.items.map((m) => m.id)).toEqual(["a", "b"]);
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(fetchPage).toHaveBeenNthCalledWith(1, {
      cursor: null,
      limit: ACTIVE_MEMBER_PAGE_LIMIT,
    });
    expect(fetchPage).toHaveBeenNthCalledWith(2, {
      cursor: "c2",
      limit: ACTIVE_MEMBER_PAGE_LIMIT,
    });
  });

  it("passes through the first failed page", async () => {
    const fetchPage = vi.fn().mockResolvedValue({ ok: false, status: 403 });
    const res = await collectActiveMemberPages(fetchPage);
    expect(res).toEqual({ ok: false, status: 403 });
  });

  it("stops after the page cap", async () => {
    const fetchPage = vi.fn().mockResolvedValue({
      ok: true,
      data: { items: [member("x")], nextCursor: "more" },
    });
    const res = await collectActiveMemberPages(fetchPage);
    expect(res.ok).toBe(true);
    expect(fetchPage).toHaveBeenCalledTimes(ACTIVE_MEMBER_MAX_PAGES);
  });
});
